/**
 * 《小小军团：合战三国》轻量个人开发者云端激活码核销后端
 * 基于 Cloudflare Workers + KV（标准 Web Fetch API，可直接迁移至腾讯云 SCF / 阿里云 FC / Deno Deploy）
 *
 * 接口清单：
 * 1. POST /api/admin/generate  (需 Authorization: Bearer <ADMIN_SECRET>)
 *    入参：{ productId: string, prefix?: string, count?: number }
 *    出参：{ ok: true, productId, count, codes: ["SG6-XXXX-XXXX", ...] }
 * 2. POST /api/redeem
 *    入参：{ code: string, deviceId: string }
 *    出参：{ success: boolean, productId?: string, code?: string, isRestore?: boolean, message: string }
 */

export interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): { get(): DurableObjectStub };
}

interface DurableObjectState {
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

export interface Env {
  CODES_KV: KVNamespace;
  ADMIN_SECRET: string;
  CODE_LOCKS?: DurableObjectNamespace;
}

interface StoredCodeRecord {
  productId: string;
  createdAt: number;
  redeemedBy: string | null;
  redeemedAt: number | null;
}

// 严格剔除 0 / O / 1 / I 易混淆字符的 32 字符安全码表
const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEFAULT_PREFIX_MAP: Record<string, string> = {
  prod_first_topup_6: 'SG6',
  prod_monthly_gold: 'SGM',
  prod_battle_pass: 'SGB',
  prod_ad_free: 'SGA',
};

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function randomBlock(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SAFE_ALPHABET[bytes[i] % SAFE_ALPHABET.length];
  }
  return out;
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

async function generateCodesAtomically(
  productId: string,
  prefix: string,
  count: number,
  env: Env,
): Promise<Response> {
  const codes: string[] = [];
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    let code = '';
    for (let retry = 0; retry < 10; retry++) {
      const candidate = `${prefix}-${randomBlock(4)}-${randomBlock(4)}`;
      const exists = await env.CODES_KV.get(`code:${candidate}`);
      if (!exists) {
        code = candidate;
        break;
      }
    }
    if (!code) continue;

    const record: StoredCodeRecord = {
      productId,
      createdAt: now,
      redeemedBy: null,
      redeemedAt: null,
    };
    await env.CODES_KV.put(`code:${code}`, JSON.stringify(record));
    codes.push(code);
  }

  return jsonResponse({ ok: true, productId, prefix, count: codes.length, codes });
}

async function redeemCodeAtomically(code: string, deviceId: string, env: Env): Promise<Response> {
  const kvKey = `code:${code}`;
  const rawRecord = await env.CODES_KV.get(kvKey);
  if (!rawRecord) {
    return jsonResponse({ success: false, message: 'Activation code not found' }, 404);
  }

  let record: StoredCodeRecord;
  try {
    record = JSON.parse(rawRecord) as StoredCodeRecord;
  } catch {
    return jsonResponse({ success: false, message: 'Stored activation record is invalid' }, 500);
  }

  if (record.redeemedBy && record.redeemedBy !== deviceId) {
    return jsonResponse({ success: false, message: 'Activation code is already bound to another device' }, 403);
  }

  if (record.redeemedBy === deviceId) {
    return jsonResponse({
      success: true,
      productId: record.productId,
      code,
      isRestore: true,
      message: 'Activation restored for this device',
    });
  }

  const updated: StoredCodeRecord = {
    ...record,
    redeemedBy: deviceId,
    redeemedAt: Date.now(),
  };
  await env.CODES_KV.put(kvKey, JSON.stringify(updated));

  return jsonResponse({
    success: true,
    productId: record.productId,
    code,
    isRestore: false,
    message: 'Activation succeeded',
  });
}

export class CodeRedeemLock {
  constructor(private readonly state: DurableObjectState, private readonly env: Env) {}

  async fetch(request: Request): Promise<Response> {
    let body: { op?: string; productId?: string; prefix?: string; count?: number; code?: string; deviceId?: string };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonResponse({ ok: false, success: false, message: 'Invalid JSON body' }, 400);
    }

    return this.state.blockConcurrencyWhile(async () => {
      if (body.op === 'generate') {
        return generateCodesAtomically(body.productId || '', body.prefix || 'SGK', body.count || 10, this.env);
      }
      return redeemCodeAtomically(normalizeCode(body.code || ''), (body.deviceId || '').trim(), this.env);
    });
  }
}

async function handleAdminGenerate(request: Request, env: Env): Promise<Response> {
  const authHeader = request.headers.get('Authorization') || '';
  const expected = `Bearer ${env.ADMIN_SECRET}`;
  if (!env.ADMIN_SECRET || authHeader !== expected) {
    return jsonResponse({ ok: false, message: 'Unauthorized: invalid ADMIN_SECRET' }, 401);
  }
  if (!env.CODE_LOCKS) {
    return jsonResponse({ ok: false, message: 'CODE_LOCKS is not configured' }, 503);
  }

  let body: { productId?: string; prefix?: string; count?: number };
  try {
    body = (await request.json()) as { productId?: string; prefix?: string; count?: number };
  } catch {
    return jsonResponse({ ok: false, message: 'Invalid JSON body' }, 400);
  }

  const productId = (body.productId || '').trim();
  if (!productId) return jsonResponse({ ok: false, message: 'productId is required' }, 400);
  const rawPrefix = (body.prefix || DEFAULT_PREFIX_MAP[productId] || 'SGK').trim().toUpperCase();
  const prefix = rawPrefix.replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'SGK';
  const count = Math.max(1, Math.min(500, Math.floor(Number(body.count) || 10)));
  const lock = env.CODE_LOCKS.idFromName(`generate:${productId}:${prefix}`).get();
  return lock.fetch(new Request(request.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op: 'generate', productId, prefix, count }),
  }));
}

async function handleRedeem(request: Request, env: Env): Promise<Response> {
  let body: { code?: string; deviceId?: string };
  try {
    body = (await request.json()) as { code?: string; deviceId?: string };
  } catch {
    return jsonResponse({ success: false, message: 'Invalid JSON body' }, 400);
  }

  const code = normalizeCode(body.code || '');
  const deviceId = (body.deviceId || '').trim();
  if (!code || code.length < 6) return jsonResponse({ success: false, message: 'Invalid activation code' }, 400);
  if (!deviceId || deviceId.length > 256) return jsonResponse({ success: false, message: 'Invalid deviceId' }, 400);
  if (!env.CODE_LOCKS) return jsonResponse({ success: false, message: 'CODE_LOCKS is not configured' }, 503);

  const lock = env.CODE_LOCKS.idFromName(`redeem:${code}`).get();
  return lock.fetch(new Request(request.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op: 'redeem', code, deviceId }),
  }));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'GET' && path === '/api/health') {
      return jsonResponse({ ok: true, service: 'mw3k-redeem-worker', ts: Date.now() });
    }

    if (request.method === 'POST' && path === '/api/admin/generate') {
      return handleAdminGenerate(request, env);
    }

    if (request.method === 'POST' && path === '/api/redeem') {
      return handleRedeem(request, env);
    }

    return jsonResponse({ ok: false, message: 'Not Found' }, 404);
  },
};
