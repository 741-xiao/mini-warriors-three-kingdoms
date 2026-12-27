import { BattleRng } from '../battle/rng';

/**
 * Single source of truth for battle viewport camera, zoom bounds,
 * world clamping, hitstop freeze frames, and exponentially decaying screen shake.
 */
export class BattleCamera {
  public x: number;
  public y: number;
  public zoom: number;

  public shakeIntensity = 0;
  public shakeX = 0;
  public shakeY = 0;
  public hitstopTimer = 0;

  private shakeTimer = 0;
  private shakeMaxTimer = 0.24;
  private lastHeavyShakeAt = -1;

  public readonly worldW: number;
  public readonly worldH: number;

  constructor(worldW: number, worldH: number, initialZoom = 0.78) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.x = worldW / 2;
    this.y = worldH / 2;
    this.zoom = initialZoom;
  }

  /** Computes the ideal fitScale so the entire battlefield centers cleanly on any aspect ratio. */
  public static computeFitScale(viewW: number, viewH: number): number {
    if (viewW <= 0 || viewH <= 0) return 0.78;
    const scaleX = viewW / 1680;
    const scaleY = viewH / 860;
    return Math.max(0.21, Math.min(1.35, Math.min(scaleX, scaleY)));
  }

  public static clampZoom(zoom: number, fitScale: number): number {
    const minZ = Math.max(0.2, fitScale * 0.74);
    const maxZ = Math.max(1.65, fitScale * 2.25);
    return Math.max(minZ, Math.min(maxZ, zoom));
  }

  public computeFitScale(viewW: number, viewH: number): number {
    return BattleCamera.computeFitScale(viewW, viewH);
  }

  public clampZoom(zoom: number, fitScale: number): number {
    return BattleCamera.clampZoom(zoom, fitScale);
  }

  public clamp(viewW: number, viewH: number): void {
    const safeZoom = Math.max(0.2, this.zoom);
    const halfVisW = viewW / (2 * safeZoom);
    const halfVisH = viewH / (2 * safeZoom);
    const minX = Math.min(this.worldW / 2, Math.max(120, halfVisW - 120));
    const maxX = Math.max(this.worldW / 2, Math.min(this.worldW - 120, this.worldW - halfVisW + 120));
    const minY = Math.min(this.worldH / 2, Math.max(110, halfVisH - 110));
    const maxY = Math.max(this.worldH / 2, Math.min(this.worldH - 110, this.worldH - halfVisH + 110));
    this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(minY, Math.min(maxY, this.y));
  }

  public screenToWorld(sx: number, sy: number, viewW: number, viewH: number): { x: number; y: number } {
    return {
      x: (sx - viewW / 2) / this.zoom + this.x,
      y: (sy - viewH / 2) / this.zoom + this.y,
    };
  }

  public triggerShake(intensity: number, durationSec: number): void {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensity;
      this.shakeTimer = durationSec;
      this.shakeMaxTimer = Math.max(0.01, durationSec);
    }
  }

  public triggerHitstop(durationSec: number, animClock: number, minIntervalSec = 0.32): boolean {
    if (animClock - this.lastHeavyShakeAt > minIntervalSec) {
      this.hitstopTimer = durationSec;
      this.lastHeavyShakeAt = animClock;
      return true;
    }
    return false;
  }

  /**
   * Advances camera presentation timers (shake decay, jitter offset, hitstop countdown).
   * Uses visualRng so screen shake never perturbs deterministic gameplay rolls.
   */
  public updatePresentation(dt: number, visualRng: BattleRng): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer > 0) {
        const decay = Math.pow(this.shakeTimer / Math.max(0.01, this.shakeMaxTimer), 1.6);
        const amp = this.shakeIntensity * decay;
        this.shakeX = visualRng.range(-1, 1) * amp;
        this.shakeY = visualRng.range(-1, 1) * amp;
      } else {
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }
  }

  public reset(x = this.worldW / 2, y = this.worldH / 2, zoom = 0.76): void {
    this.x = x;
    this.y = y;
    this.zoom = zoom;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.shakeMaxTimer = 0.24;
    this.shakeX = 0;
    this.shakeY = 0;
    this.hitstopTimer = 0;
    this.lastHeavyShakeAt = -1;
  }
}
