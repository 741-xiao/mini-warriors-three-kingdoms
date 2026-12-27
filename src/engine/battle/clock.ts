/**
 * Fixed-timestep simulation clock & frame-rate-independent damping utilities.
 * Ensures 1x..4x speed multipliers and 60Hz/120Hz/144Hz displays produce identical trajectories.
 */

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;
// 0.05s frames at 4x speed require 12 fixed steps. Keep enough headroom so
// the advertised speed does not silently lose simulation time on slow devices.
export const MAX_SUBSTEPS = 16;

const EPSILON = 1e-9;

export class FixedTimestepClock {
  private accumulator = 0;
  private totalSteps = 0;

  public reset(): void {
    this.accumulator = 0;
    this.totalSteps = 0;
  }

  public getStepCount(): number {
    return this.totalSteps;
  }

  public getAlpha(): number {
    return Math.max(0, Math.min(1, this.accumulator / FIXED_DT));
  }

  /**
   * Advances simulation time using fixed FIXED_DT steps.
   * Returns the number of fixed steps executed during this frame.
   */
  public advance(
    rawDt: number,
    speedMultiplier: number,
    stepFn: (fixedDt: number) => void
  ): number {
    if (rawDt <= 0 || speedMultiplier <= 0) return 0;

    const clampedRaw = Math.min(MAX_FRAME_DT, rawDt);
    this.accumulator += clampedRaw * speedMultiplier;

    let steps = 0;
    while (this.accumulator + EPSILON >= FIXED_DT && steps < MAX_SUBSTEPS) {
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      this.totalSteps++;
      steps++;
      stepFn(FIXED_DT);
    }

    // Prevent spiral of death if simulation cannot keep up with high speed multipliers.
    if (steps >= MAX_SUBSTEPS && this.accumulator > FIXED_DT) {
      this.accumulator = 0;
    }

    return steps;
  }
}

/**
 * Frame-rate-independent exponential velocity damping.
 * @param v Current velocity component
 * @param factorAt60Hz Per-frame retention factor calibrated at 60Hz (e.g. 0.8 or 0.85)
 * @param dt Delta time in seconds
 */
export function dampVelocity(v: number, factorAt60Hz: number, dt: number): number {
  return v * Math.pow(factorAt60Hz, dt * 60);
}
