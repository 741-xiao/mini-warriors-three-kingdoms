/**
 * 带 schemaVersion、有序版本迁移链 migrate()、防篡改签名校验、损坏备份与跨端 StorageAdapter 的存档管理器
 * - Web 端自动使用 WebLocalStorageAdapter
 * - 打包 Capacitor Android/iOS APK 后自动无缝切换至 CapacitorPreferencesAdapter
 */

import { SAVE_KEYS } from '../config/appConfig';

export const CURRENT_SAVE_SCHEMA_VERSION = 2;
const SAVE_ENVELOPE_KEY = SAVE_KEYS.CURRENT;
const LEGACY_V1_KEY = SAVE_KEYS.LEGACY_V1;
const DEFAULT_BACKUP_KEY = SAVE_KEYS.BACKUP;
const SIGN_SALT = 'MW3K_TRINITI_CHECKSUM_2026_V2';

export type SaveLifecycleEvent = 'loaded' | 'migrated' | 'tampered' | 'parse_error' | 'saved';

export interface SaveLifecycleDetail {
  fromVersion?: number;
  toVersion?: number;
  reason?: string;
}

export type SaveLifecycleListener = (event: SaveLifecycleEvent, detail?: SaveLifecycleDetail) => void;

export type MigrationFn = (raw: Record<string, unknown>) => Record<string, unknown>;
export type MigrationRegistry = Record<number, MigrationFn>;

export interface SaveManagerOptions {
  adapter?: StorageAdapter;
  migrations?: MigrationRegistry;
  backupKey?: string;
  onLifecycleEvent?: SaveLifecycleListener;
}

export interface StorageAdapter {
  readonly name: string;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** 异步原生同步钩子（Capacitor Preferences 在后台持久化，不阻塞首帧） */
  syncAsync?: (key: string, value: string) => Promise<void>;
}

/** Web 浏览器 localStorage 适配器 */
export class WebLocalStorageAdapter implements StorageAdapter {
  readonly name: string = 'WebLocalStorage';

  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore quota error
    }
  }

  removeItem(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

interface CapacitorGlobal {
  Plugins?: {
    Preferences?: {
      set: (opts: { key: string; value: string }) => Promise<void>;
      get: (opts: { key: string }) => Promise<{ value: string | null }>;
      remove: (opts: { key: string }) => Promise<void>;
    };
  };
}

/** Capacitor 原生 Preferences 适配器（打包 Android/iOS APK 时自动双写原生存储，同步读写走内存+Web缓存零延迟） */
export class CapacitorPreferencesAdapter extends WebLocalStorageAdapter {
  override readonly name = 'CapacitorPreferences';

  override setItem(key: string, value: string): void {
    super.setItem(key, value);
    void this.syncAsync(key, value);
  }

  syncAsync = async (key: string, value: string): Promise<void> => {
    const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    const prefs = cap?.Plugins?.Preferences;
    if (prefs) {
      try {
        await prefs.set({ key, value });
      } catch {
        // fallback already stored in localStorage
      }
    }
  };
}

export interface SaveEnvelope<T> {
  schemaVersion: number;
  updatedAt: number;
  signature: string;
  data: T;
}

/** 轻量 FNV-1a 防篡改校验签名（无异步 crypto 依赖，兼容所有 WebView/APK） */
export function computeSaveSignature(payloadJson: string, schemaVersion: number): string {
  const input = `${SIGN_SALT}|v${schemaVersion}|${payloadJson}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifySaveSignature<T>(env: SaveEnvelope<T>): boolean {
  try {
    const serialized = JSON.stringify(env.data);
    return computeSaveSignature(serialized, env.schemaVersion) === env.signature;
  } catch {
    return false;
  }
}

function isStorageAdapter(val: unknown): val is StorageAdapter {
  return (
    typeof val === 'object' &&
    val !== null &&
    typeof (val as StorageAdapter).getItem === 'function' &&
    typeof (val as StorageAdapter).setItem === 'function' &&
    typeof (val as StorageAdapter).removeItem === 'function'
  );
}

export class SaveManager<T extends object = Record<string, unknown>> {
  private adapter: StorageAdapter;
  private migrations: MigrationRegistry;
  private backupKey: string;
  private onLifecycleEvent?: SaveLifecycleListener;

  constructor(adapterOrOptions?: StorageAdapter | SaveManagerOptions) {
    const opts: SaveManagerOptions = isStorageAdapter(adapterOrOptions)
      ? { adapter: adapterOrOptions }
      : (adapterOrOptions ?? {});
    const hasCap =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor?.Plugins?.Preferences);
    this.adapter = opts.adapter || (hasCap ? new CapacitorPreferencesAdapter() : new WebLocalStorageAdapter());
    this.migrations = { ...(opts.migrations ?? {}) };
    this.backupKey = opts.backupKey ?? DEFAULT_BACKUP_KEY;
    this.onLifecycleEvent = opts.onLifecycleEvent;
  }

  getAdapterName(): string {
    return this.adapter.name;
  }

  registerMigration(fromVersion: number, fn: MigrationFn): void {
    this.migrations[fromVersion] = fn;
  }

  setLifecycleListener(listener?: SaveLifecycleListener): void {
    this.onLifecycleEvent = listener;
  }

  private emitLifecycle(event: SaveLifecycleEvent, detail?: SaveLifecycleDetail): void {
    this.onLifecycleEvent?.(event, detail);
  }

  private backupCorrupted(raw: string): void {
    this.adapter.setItem(this.backupKey, raw);
  }

  /** 有序版本迁移链：按版本号逐步执行 v1 -> v2 -> v3 -> ... 确保旧存档无缝升级不丢数据 */
  migrate(rawObj: Record<string, unknown>, fromVersion: number, fallbackFactory: () => T): T {
    let version = Math.max(1, Math.floor(fromVersion));
    let current: Record<string, unknown> = { ...rawObj };
    while (version < CURRENT_SAVE_SCHEMA_VERSION) {
      const step = this.migrations[version];
      if (step) {
        current = step(current);
      }
      version += 1;
    }
    return { ...fallbackFactory(), ...current } as T;
  }

  load(fallbackFactory: () => T): { data: T; migrated: boolean; tampered: boolean } {
    // 1. 优先读取 v2 带签名信封
    const rawV2 = this.adapter.getItem(SAVE_ENVELOPE_KEY);
    if (rawV2) {
      try {
        const env = JSON.parse(rawV2) as SaveEnvelope<Record<string, unknown>>;
        if (
          env &&
          Number.isSafeInteger(env.schemaVersion) &&
          env.schemaVersion >= 1 &&
          env.data &&
          typeof env.data === 'object'
        ) {
          const valid = verifySaveSignature(env);
          if (!valid) {
            this.backupCorrupted(rawV2);
            this.emitLifecycle('tampered', {
              fromVersion: env.schemaVersion,
              toVersion: CURRENT_SAVE_SCHEMA_VERSION,
              reason: 'signature_mismatch',
            });
            console.warn('[SaveManager] 检测到存档签名异常，已备份原始存档并回退默认基线');
            return { data: fallbackFactory(), migrated: false, tampered: true };
          }
          if (env.schemaVersion > CURRENT_SAVE_SCHEMA_VERSION) {
            this.backupCorrupted(rawV2);
            this.emitLifecycle('parse_error', {
              fromVersion: env.schemaVersion,
              toVersion: CURRENT_SAVE_SCHEMA_VERSION,
              reason: 'future_schema_version',
            });
            return { data: fallbackFactory(), migrated: false, tampered: false };
          }
          if (env.schemaVersion < CURRENT_SAVE_SCHEMA_VERSION) {
            const migratedData = this.migrate(env.data, env.schemaVersion, fallbackFactory);
            this.save(migratedData);
            this.emitLifecycle('migrated', {
              fromVersion: env.schemaVersion,
              toVersion: CURRENT_SAVE_SCHEMA_VERSION,
            });
            return { data: migratedData, migrated: true, tampered: false };
          }
          const loaded = this.migrate(env.data, env.schemaVersion, fallbackFactory);
          this.emitLifecycle('loaded', {
            fromVersion: env.schemaVersion,
            toVersion: CURRENT_SAVE_SCHEMA_VERSION,
          });
          return {
            data: loaded,
            migrated: false,
            tampered: false,
          };
        }
        // Envelope structure is invalid
        this.backupCorrupted(rawV2);
        this.emitLifecycle('parse_error', { reason: 'invalid_envelope_structure' });
      } catch {
        this.backupCorrupted(rawV2);
        this.emitLifecycle('parse_error', { reason: 'json_parse_failed' });
      }
    }

    // 2. 自动兼容迁移旧版 v1 存档
    const rawV1 = this.adapter.getItem(LEGACY_V1_KEY);
    if (rawV1) {
      try {
        const oldData = JSON.parse(rawV1) as Record<string, unknown>;
        if (oldData && typeof oldData === 'object') {
          const upgraded = this.migrate(oldData, 1, fallbackFactory);
          this.save(upgraded);
          this.emitLifecycle('migrated', {
            fromVersion: 1,
            toVersion: CURRENT_SAVE_SCHEMA_VERSION,
          });
          return { data: upgraded, migrated: true, tampered: false };
        }
        this.backupCorrupted(rawV1);
        this.emitLifecycle('parse_error', { fromVersion: 1, reason: 'invalid_legacy_v1_structure' });
      } catch {
        this.backupCorrupted(rawV1);
        this.emitLifecycle('parse_error', { fromVersion: 1, reason: 'legacy_v1_json_parse_failed' });
      }
    }

    return { data: fallbackFactory(), migrated: false, tampered: false };
  }

  save(data: T): void {
    const serialized = JSON.stringify(data);
    const envelope: SaveEnvelope<T> = {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      updatedAt: Date.now(),
      signature: computeSaveSignature(serialized, CURRENT_SAVE_SCHEMA_VERSION),
      data,
    };
    this.adapter.setItem(SAVE_ENVELOPE_KEY, JSON.stringify(envelope));
    this.emitLifecycle('saved', { toVersion: CURRENT_SAVE_SCHEMA_VERSION });
  }

  clear(): void {
    this.adapter.removeItem(SAVE_ENVELOPE_KEY);
    this.adapter.removeItem(LEGACY_V1_KEY);
  }
}
