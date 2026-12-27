/**
 * Deterministic 32-bit PRNG (Mulberry32) for BattleEngine simulation and visual streams.
 * Keeping simulation RNG separate from visual/cosmetic RNG ensures VFX never desync combat.
 */
export class BattleRng {
  private readonly initialSeed: number;
  private state: number;

  constructor(seed?: number) {
    const normalized = (seed !== undefined ? seed : (Date.now() ^ 0x9e3779b9)) >>> 0;
    this.initialSeed = normalized;
    this.state = normalized;
  }

  /** Returns the original unsigned 32-bit seed used to initialize this stream. */
  public getSeed(): number {
    return this.initialSeed;
  }

  /** Resets the PRNG stream back to a given seed (or its initial seed if omitted). */
  public reset(seed?: number): void {
    this.state = (seed !== undefined ? seed : this.initialSeed) >>> 0;
  }

  /** Returns a deterministic float in [0, 1). */
  public next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a deterministic float in [min, max). */
  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns a deterministic integer in [min, max] (inclusive). */
  public int(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi <= lo) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** Returns true with probability p (in [0, 1]). */
  public chance(p: number): boolean {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return this.next() < p;
  }

  /** Deterministically picks a random element from a non-empty array. */
  public pick<T>(arr: readonly T[]): T | undefined {
    if (arr.length === 0) return undefined;
    return arr[Math.floor(this.next() * arr.length)];
  }
}
