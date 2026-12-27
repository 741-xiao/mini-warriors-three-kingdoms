import { BattleRng } from '../engine/battle/rng';

export interface ForAllOptions {
  seed?: number;
  trials?: number;
}

const DEFAULT_SEED = 0x20261214;
const DEFAULT_TRIALS = 50;

function safeSerialize(value: unknown): string {
  try {
    return JSON.stringify(value, (_key, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v));
  } catch {
    return String(value);
  }
}

/**
 * Deterministic property-based test runner backed by BattleRng (Mulberry32).
 * On failure, throws an Error containing the failing seed, trial index, and counterexample.
 */
export function forAll<T>(
  options: ForAllOptions,
  gen: (rng: BattleRng) => T,
  predicate: (value: T, trial: number) => void
): void {
  const seed = options.seed ?? DEFAULT_SEED;
  const trials = options.trials ?? DEFAULT_TRIALS;
  const rng = new BattleRng(seed);

  for (let trial = 0; trial < trials; trial++) {
    const sample = gen(rng);
    try {
      predicate(sample, trial);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const failure = new Error(
        `Property failed on trial ${trial}/${trials} (seed=${seed})\n` +
          `Counterexample: ${safeSerialize(sample)}\n` +
          `Failure: ${detail}`
      );
      if (err instanceof Error && err.stack) {
        failure.stack = `${failure.message}\nCaused by:\n${err.stack}`;
      }
      throw failure;
    }
  }
}

/** Generates a deterministic integer in [min, max] (inclusive). */
export function genInt(rng: BattleRng, min: number, max: number): number {
  return rng.int(min, max);
}

/** Generates a deterministic float in [min, max). */
export function genFloat(rng: BattleRng, min: number, max: number): number {
  return rng.range(min, max);
}

/** Generates a deterministic boolean with probability p of being true (default 0.5). */
export function genBool(rng: BattleRng, p = 0.5): boolean {
  return rng.chance(p);
}

/** Deterministically picks one element from a non-empty readonly array. */
export function genOneOf<T>(rng: BattleRng, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('genOneOf requires a non-empty array');
  }
  return items[rng.int(0, items.length - 1)];
}

const DEFAULT_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';

/** Generates a deterministic string with length in [minLen, maxLen]. */
export function genString(
  rng: BattleRng,
  minLen = 1,
  maxLen = 16,
  alphabet = DEFAULT_ALPHABET
): string {
  const len = rng.int(Math.max(0, minLen), Math.max(minLen, maxLen));
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[rng.int(0, alphabet.length - 1)];
  }
  return out;
}
