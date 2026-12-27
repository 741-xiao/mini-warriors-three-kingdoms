import { describe, expect, it } from 'vitest';
import { CodeRedeemLock } from './worker';

function makeHarness() {
  const records = new Map<string, string>([
    [
      'code:SG6-AAAA-BBBB',
      JSON.stringify({ productId: 'prod_first_topup_6', createdAt: 1, redeemedBy: null, redeemedAt: null }),
    ],
  ]);
  const env = {
    CODES_KV: {
      get: async (key: string) => records.get(key) ?? null,
      put: async (key: string, value: string) => void records.set(key, value),
      delete: async (key: string) => void records.delete(key),
    },
    ADMIN_SECRET: 'test',
  };
  let tail = Promise.resolve();
  const state = {
    blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T> {
      const run = tail.then(callback);
      tail = run.then(() => undefined, () => undefined);
      return run;
    },
  };
  return { env, state, records };
}

describe('CodeRedeemLock', () => {
  it('serializes concurrent redemptions so only one device can bind a code', async () => {
    const { env, state, records } = makeHarness();
    const lock = new CodeRedeemLock(state, env);
    const redeem = (deviceId: string) => lock.fetch(new Request('https://test.invalid', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'redeem', code: 'SG6-AAAA-BBBB', deviceId }),
    }));

    const results = await Promise.all([redeem('device-a'), redeem('device-b')]);

    expect(results.map((response) => response.status).sort()).toEqual([200, 403]);
    const record = JSON.parse(records.get('code:SG6-AAAA-BBBB')!);
    expect(['device-a', 'device-b']).toContain(record.redeemedBy);
  });
});
