import type { BattleUnit } from '../battleEngine';
import type { BattleCamera } from './cameraController';

export interface BattleProjectileView {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly kind: 'arrow' | 'magic' | 'heal' | 'snipe';
  readonly side: 'player' | 'enemy';
}

export interface BattleGroundArrowView {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleSlashArcView {
  readonly x: number;
  readonly y: number;
  readonly facingRight: boolean;
  readonly radius: number;
  readonly color: string;
  readonly isHero: boolean;
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleParticleView {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly color: string;
  readonly kind: 'spark' | 'dust';
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleVisualEffectView {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: string;
  readonly kind: 'ring' | 'lightning' | 'wind' | 'hearts' | 'heal' | 'buff' | 'root' | 'reflect' | 'arrows' | 'slash';
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleFloatingTextView {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly color: string;
  readonly size: number;
  readonly isCrit?: boolean;
  readonly isBanner?: boolean;
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleSpeechBubbleView {
  readonly unitUid: number;
  readonly text: string;
  readonly timer: number;
  readonly maxTimer: number;
}

export interface BattleBreakStampView {
  readonly x: number;
  readonly y: number;
  readonly timer: number;
  readonly maxTimer: number;
}

/**
 * Read-only snapshot interface passed to IBattleRenderer implementations
 * (Canvas2D today; PixiJS / WebGL in future versions).
 */
export interface BattleRenderState {
  readonly worldW: number;
  readonly worldH: number;
  readonly playerOnLeft: boolean;
  readonly elapsedSec: number;
  readonly animClock: number;
  readonly finished: boolean;
  readonly camera: BattleCamera;
  readonly units: readonly BattleUnit[];
  readonly unitMap: ReadonlyMap<number, BattleUnit>;
  readonly projectiles: readonly BattleProjectileView[];
  readonly groundArrows: readonly BattleGroundArrowView[];
  readonly slashArcs: readonly BattleSlashArcView[];
  readonly particles: readonly BattleParticleView[];
  readonly effects: readonly BattleVisualEffectView[];
  readonly floatingTexts: readonly BattleFloatingTextView[];
  readonly speechBubbles: readonly BattleSpeechBubbleView[];
  readonly breakStamps: readonly BattleBreakStampView[];
  readonly selectedStratagemId: string | null;
  readonly hoverWorldX: number;
  readonly hoverWorldY: number;
}

export interface IBattleRenderer {
  render(state: BattleRenderState, ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void;
  dispose?(): void;
}
