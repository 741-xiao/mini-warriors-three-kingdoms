import { TypedEventBus } from '../../core/eventBus';

/**
 * Strongly-typed battle simulation events emitted by BattleEngine.
 * Consumed by audio bridges, telemetry, replays, and UI hooks without tight coupling.
 */
export interface BattleEventMap {
  'battle:start': {
    playerTotal: number;
    enemyTotal: number;
    cityId: string | null;
    seed: number;
  };
  'unit:attack': {
    attackerUid: number;
    targetUid: number;
    kind: 'melee' | 'arrow' | 'magic' | 'heal' | 'snipe';
    side: 'player' | 'enemy';
    x: number;
    y: number;
  };
  'unit:damage': {
    attackerUid: number | null;
    targetUid: number;
    amount: number;
    isCrit: boolean;
    isSkill: boolean;
    x: number;
    y: number;
  };
  'unit:heal': {
    healerUid: number | null;
    targetUid: number;
    amount: number;
    x: number;
    y: number;
  };
  'unit:death': {
    killerUid: number | null;
    victimUid: number;
    isHero: boolean;
    side: 'player' | 'enemy';
    x: number;
    y: number;
  };
  'hero:skill': {
    heroUid: number;
    heroId: string;
    skillName: string;
    side: 'player' | 'enemy';
    x: number;
    y: number;
  };
  'stratagem:cast': {
    stratagemId: string;
    name: string;
    level: number;
    radius: number;
    x: number;
    y: number;
  };
  'squad:wiped': {
    squadId: string;
    heroId: string;
    side: 'player' | 'enemy';
    x: number;
    y: number;
  };
  'projectile:land': {
    kind: 'arrow' | 'magic' | 'heal' | 'snipe';
    hit: boolean;
    x: number;
    y: number;
  };
  'battle:finish': {
    victory: boolean;
    durationSec: number;
    playerAlive: number;
    enemyAlive: number;
  };
}

export type BattleEventBus = TypedEventBus<BattleEventMap>;

export function createBattleEventBus(): BattleEventBus {
  return new TypedEventBus<BattleEventMap>();
}
