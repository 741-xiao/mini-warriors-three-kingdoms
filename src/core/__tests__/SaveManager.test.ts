import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SaveManager,
  StorageAdapter,
  computeSaveSignature,
  verifySaveSignature,
} from '../SaveManager';
import { SAVE_KEYS } from '../../config/appConfig';

class MemoryStorageAdapter implements StorageAdapter {
  readonly name = 'MemoryStorage';
  readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }
}

interface MockState {
  gold: number;
  lordLevel: number;
  migratedTag?: string;
}

const defaultFactory = (): MockState => ({ gold: 100, lordLevel: 1 });

describe('SaveManager', () => {
  it('saves and loads data with valid FNV-1a signature', () => {
    const adapter = new MemoryStorageAdapter();
    const events: string[] = [];
    const manager = new SaveManager<MockState>({
      adapter,
      onLifecycleEvent: (evt) => events.push(evt),
    });

    manager.save({ gold: 999, lordLevel: 12 });
    expect(events).toContain('saved');

    const loaded = manager.load(defaultFactory);
    expect(loaded.data).toEqual({ gold: 999, lordLevel: 12 });
    expect(loaded.tampered).toBe(false);
    expect(loaded.migrated).toBe(false);
    expect(events).toContain('loaded');
  });

  it('detects tampered save, backs up raw payload, and falls back safely', () => {
    const adapter = new MemoryStorageAdapter();
    const events: string[] = [];
    const manager = new SaveManager<MockState>({
      adapter,
      onLifecycleEvent: (evt) => events.push(evt),
    });

    manager.save({ gold: 500, lordLevel: 5 });
    const raw = adapter.getItem(SAVE_KEYS.CURRENT)!;
    const tampered = raw.replace('"gold":500', '"gold":999999');
    adapter.setItem(SAVE_KEYS.CURRENT, tampered);

    const loaded = manager.load(defaultFactory);
    expect(loaded.data).toEqual(defaultFactory());
    expect(loaded.tampered).toBe(true);
    expect(events).toContain('tampered');
    expect(adapter.getItem(SAVE_KEYS.BACKUP)).toBe(tampered);
  });

  it('migrates legacy v1 save to current schema version via MigrationRegistry', () => {
    const adapter = new MemoryStorageAdapter();
    const events: Array<{ event: string; from?: number; to?: number }> = [];
    const manager = new SaveManager<MockState>({
      adapter,
      migrations: {
        1: (raw) => ({
          ...raw,
          gold: Number(raw.gold || 0) + 50,
          migratedTag: 'v1->v2',
        }),
      },
      onLifecycleEvent: (event, detail) =>
        events.push({ event, from: detail?.fromVersion, to: detail?.toVersion }),
    });

    adapter.setItem(SAVE_KEYS.LEGACY_V1, JSON.stringify({ gold: 200, lordLevel: 3 }));
    const loaded = manager.load(defaultFactory);

    expect(loaded.migrated).toBe(true);
    expect(loaded.data.gold).toBe(250);
    expect(loaded.data.lordLevel).toBe(3);
    expect(loaded.data.migratedTag).toBe('v1->v2');
    expect(events.some((e) => e.event === 'migrated' && e.from === 1 && e.to === CURRENT_SAVE_SCHEMA_VERSION)).toBe(true);
    // Upgraded envelope should now be persisted under current key
    expect(adapter.getItem(SAVE_KEYS.CURRENT)).not.toBeNull();
  });

  it('verifies signature helpers consistently', () => {
    const data = { gold: 42 };
    const payload = JSON.stringify(data);
    const sig = computeSaveSignature(payload, 2);
    expect(verifySaveSignature({ schemaVersion: 2, updatedAt: 1, signature: sig, data })).toBe(true);
    expect(verifySaveSignature({ schemaVersion: 3, updatedAt: 1, signature: sig, data })).toBe(false);
    expect(verifySaveSignature({ schemaVersion: 2, updatedAt: 1, signature: '00000000', data })).toBe(false);
  });

  it('rejects a valid save from a future schema version instead of loading unknown fields', () => {
    const adapter = new MemoryStorageAdapter();
    const events: string[] = [];
    const manager = new SaveManager<MockState>({
      adapter,
      onLifecycleEvent: (event) => events.push(event),
    });
    const data = { gold: 999, lordLevel: 99, futureOnly: true } as MockState & { futureOnly: boolean };
    const schemaVersion = CURRENT_SAVE_SCHEMA_VERSION + 1;
    const envelope = {
      schemaVersion,
      updatedAt: 1,
      signature: computeSaveSignature(JSON.stringify(data), schemaVersion),
      data,
    };
    const raw = JSON.stringify(envelope);
    adapter.setItem(SAVE_KEYS.CURRENT, raw);

    const loaded = manager.load(defaultFactory);

    expect(loaded.data).toEqual(defaultFactory());
    expect(loaded.tampered).toBe(false);
    expect(adapter.getItem(SAVE_KEYS.BACKUP)).toBe(raw);
    expect(events).toContain('parse_error');
  });
});
