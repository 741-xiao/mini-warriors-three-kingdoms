import type { TroopDef } from '../../types/game';
import type { BattleUnit, BattleSquad } from '../battleEngine';

/**
 * Pluggable combat registries for data-driven Troop passives, Hero skills, and Stratagems.
 * Enables v1.2+ content expansion without adding monolithic if/else branches in BattleEngine.
 */

export interface CombatContext {
  readonly elapsedSec: number;
  queryRadius(x: number, y: number, radius: number): readonly BattleUnit[];
  applyDamage(
    src: BattleUnit | null,
    tgt: BattleUnit,
    rawAmount: number,
    isSkill: boolean,
    isCrit: boolean,
    weapon: TroopDef['weapon'],
    ignoreDef?: boolean,
    knockbackSpeed?: number
  ): boolean;
  applyHeal(src: BattleUnit | null, tgt: BattleUnit, rawAmount: number): void;
}

export interface TroopPassiveHandler {
  /** Modify movement speed multiplier (default 1). */
  getMoveSpeedMultiplier?: (unit: BattleUnit, elapsedSec: number) => number;
  /** Modify incoming damage multiplier (default 1). */
  getIncomingDamageMultiplier?: (
    target: BattleUnit,
    weapon: TroopDef['weapon'],
    isSkill: boolean,
    elapsedSec: number
  ) => number;
  /** Modify outgoing attack damage before mitigation. */
  modifyOutgoingAttack?: (
    attacker: BattleUnit,
    target: BattleUnit,
    baseDamage: number,
    elapsedSec: number
  ) => { damage: number; ignoreDef?: boolean; extraCritChance?: number };
  /** Hook executed when a unit with this troop dies. */
  onDeath?: (victim: BattleUnit, killer: BattleUnit | null) => void;
  /** Hook executed per tick for squad-dependent passive stats. */
  onTick?: (unit: BattleUnit, squad: BattleSquad, dt: number) => void;
}

export type SkillHandler = (
  ctx: CombatContext,
  hero: BattleUnit,
  power: number,
  aliveSoldiers: number
) => void;

export type StratagemHandler = (
  ctx: CombatContext,
  params: {
    stratagemId: string;
    x: number;
    y: number;
    radius: number;
    level: number;
    duration: number;
  }
) => void;

export class TroopPassiveRegistry {
  private readonly handlers = new Map<string, TroopPassiveHandler>();

  public register(troopId: string, handler: TroopPassiveHandler): void {
    this.handlers.set(troopId, handler);
  }

  public get(troopId: string): TroopPassiveHandler | undefined {
    return this.handlers.get(troopId);
  }

  public has(troopId: string): boolean {
    return this.handlers.has(troopId);
  }

  public unregister(troopId: string): boolean {
    return this.handlers.delete(troopId);
  }

  public listIds(): string[] {
    return Array.from(this.handlers.keys());
  }
}

export class SkillHandlerRegistry {
  private readonly handlers = new Map<string, SkillHandler>();

  public register(effectType: string, handler: SkillHandler): void {
    this.handlers.set(effectType, handler);
  }

  public get(effectType: string): SkillHandler | undefined {
    return this.handlers.get(effectType);
  }

  public has(effectType: string): boolean {
    return this.handlers.has(effectType);
  }

  public unregister(effectType: string): boolean {
    return this.handlers.delete(effectType);
  }

  public listTypes(): string[] {
    return Array.from(this.handlers.keys());
  }
}

export class StratagemHandlerRegistry {
  private readonly handlers = new Map<string, StratagemHandler>();

  public register(stratagemId: string, handler: StratagemHandler): void {
    this.handlers.set(stratagemId, handler);
  }

  public get(stratagemId: string): StratagemHandler | undefined {
    return this.handlers.get(stratagemId);
  }

  public has(stratagemId: string): boolean {
    return this.handlers.has(stratagemId);
  }

  public unregister(stratagemId: string): boolean {
    return this.handlers.delete(stratagemId);
  }

  public listIds(): string[] {
    return Array.from(this.handlers.keys());
  }
}

export const troopPassiveRegistry = new TroopPassiveRegistry();
export const skillHandlerRegistry = new SkillHandlerRegistry();
export const stratagemHandlerRegistry = new StratagemHandlerRegistry();
