import {
  BattleResult,
  FormationSlot,
  HeroTemplate,
  OwnedHero,
  PlayerState,
  TroopDef,
} from '../types/game';
import { HERO_TEMPLATES } from '../data/heroes';
import { getCounterMultiplier, getSquadSoldierCount, TROOPS } from '../data/troops';
import { STRATAGEM_MAP } from '../data/stratagems';
import { computeHeroStats, getHeroTalismanBonuses, getTroopLevelForCategory } from '../state/gameState';
import { HERO_SKILL_UPGRADE_CONFIG } from '../config/upgradeCost';
import { getMaxBaguaPoints } from '../data/buildings';
import { preloadHeroSprites } from './spriteRenderer';
import { SpatialHashGrid } from './spatialHashGrid';
import { attachBattleAudio } from '../audio/battleAudioBridge';
import { BattleRng } from './battle/rng';
import { BattleEventBus, createBattleEventBus } from './battle/events';
import { FixedTimestepClock, MAX_FRAME_DT, dampVelocity } from './battle/clock';
import { BattleCamera } from './render/cameraController';
import type { BattleRenderState, IBattleRenderer } from './render/IBattleRenderer';
import { Canvas2DBattleRenderer } from './render/canvas2dRenderer';

import { WORLD_W, WORLD_H } from './battleTerrain';
export { WORLD_W, WORLD_H };
export const GRID_CELL_SIZE = 64;
const MAX_GROUND_ARROWS = 180;

const STRATAGEM_FX_KIND_MAP: Record<string, VisualEffect['kind']> = {
  meirenji: 'hearts',
  huanbingzhiji: 'root',
  jijiangfa: 'buff',
  jiangjijiuji: 'reflect',
  caochuanjiejian: 'arrows',
};

function swapRemove<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

export interface BattleEngineOptions {
  headless?: boolean;
  seed?: number;
  renderer?: IBattleRenderer;
}

export interface BattleUnit {
  uid: number;
  squadId: string;
  heroId: string;
  side: 'player' | 'enemy';
  isHero: boolean;
  tpl: HeroTemplate;
  troop: TroopDef;
  row: number;
  slotOffsetX: number;
  slotOffsetY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  // 瞬时受击击退速度（每帧乘以 0.85 阻尼迅速刹停）
  kbVx: number;
  kbVy: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  baseDef: number;
  dodge: number;
  crit: number;
  speed: number;
  range: number;
  attackInterval: number;
  attackTimer: number;
  attackCount: number;
  skillCdTimer: number;
  targetUid: number | null;
  retargetTimer: number;
  facingRight: boolean;
  isMoving: boolean;
  // 随机错峰相位 0..2π
  phase: number;
  // 受击纯白高亮计时器（60ms = 0.06s）
  hitFlashTimer: number;
  // 骑兵移动扬尘计时器
  dustTimer: number;
  // 近战三段式状态机：前摇(80~120ms) -> 爆发(50~80ms) -> 后摇(150ms)
  meleeElapsed: number;
  windupDur: number;
  strikeDur: number;
  recoverDur: number;
  strikeHitApplied: boolean;
  meleeTargetUid: number | null;
  alive: boolean;
  firstStrikeDone: boolean;
  kills: number;
  // 状态计时器
  stunTimer: number;
  charmTimer: number;
  rootTimer: number;
  polymorphTimer: number;
  spdBuffTimer: number;
  spdBuffAmt: number;
  atkBuffTimer: number;
  atkBuffAmt: number;
  atkDebuffTimer: number;
  antiHealTimer: number;
  skillDmgRedTimer: number;
  reflectTimer: number;
  reflectRatio: number;
  rangedImmuneTimer: number;
  isSoloLane: boolean;
  // 技能等级 & 兵符词条战斗属性
  skillLevel: number;
  cavChargeDmg: number;
  cavMoveSpeedPct: number;
  arrowReflectChance: number;
  lifestealPct: number;
  archerDmgPct: number;
  skillCooldownPct: number;
}

export interface BattleSquad {
  id: string;
  side: 'player' | 'enemy';
  heroId: string;
  tpl: HeroTemplate;
  troop: TroopDef;
  row: number;
  col: number;
  anchorX: number;
  anchorY: number;
  cx: number;
  cy: number;
  heroUnit: BattleUnit;
  soldiers: BattleUnit[];
  units: BattleUnit[];
  aliveCount: number;
  aliveSoldiers: number;
  targetSquadId: string | null;
  retargetTimer: number;
  engagedByCount: number;
  isSoloLane: boolean;
  cavMoveSpeedPct: number;
}

interface Projectile {
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  arcHeight: number;
  angle: number; // 速度切线实时旋转角
  targetUid: number;
  sourceUid: number;
  progress: number;
  duration: number;
  kind: 'arrow' | 'magic' | 'heal' | 'snipe';
  damage: number;
  isCrit: boolean;
  willMissGround: boolean; // 散射落空插地箭
  side: 'player' | 'enemy';
  weapon: TroopDef['weapon'];
  troopId: string;
}

/** 未命中或落地插在地面保留 2 秒淡出的箭矢 */
interface GroundArrow {
  x: number;
  y: number;
  angle: number;
  timer: number; // 初始 2.0s
  maxTimer: number;
}

/** 程序化半月形近战挥砍刀光弧线 */
interface SlashArc {
  x: number;
  y: number;
  facingRight: boolean;
  radius: number;
  color: string;
  isHero: boolean;
  timer: number;
  maxTimer: number;
}

/** 命中爆出的 4~8 个小火花粒子 & 骑兵脚下淡出尘土粒子 */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust';
  timer: number;
  maxTimer: number;
}

interface VisualEffect {
  x: number;
  y: number;
  radius: number;
  color: string;
  kind: 'ring' | 'lightning' | 'wind' | 'hearts' | 'heal' | 'buff' | 'root' | 'reflect' | 'arrows' | 'slash';
  timer: number;
  maxTimer: number;
}

interface FloatingText {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  text: string;
  color: string;
  size: number;
  isCrit?: boolean;
  timer: number;
  maxTimer: number;
  isBanner?: boolean;
}

interface ActiveStratagemZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  level: number;
  timer: number;
  tickAccum: number;
}

export interface BattleHudSnapshot {
  elapsedSec: number;
  timeLimitSec: number;
  playerOnLeft: boolean;
  playerAlive: number;
  playerTotal: number;
  enemyAlive: number;
  enemyTotal: number;
  playerSquadsAlive: number;
  enemySquadsAlive: number;
  baguaPoints: number;
  maxBaguaPoints: number;
  stratagemCooldowns: Record<string, number>;
  feedMessages: string[];
  finished: boolean;
  result: BattleResult | null;
}

interface SpeechBubble {
  unitUid: number;
  text: string;
  timer: number;
  maxTimer: number;
}

interface BreakStamp {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

export interface EnemyUnitSpec {
  heroId: string;
  troopId: string;
  level: number;
  row: number;
  col: number;
}

export class BattleEngine {
  public squads: BattleSquad[] = [];
  private squadMap: Map<string, BattleSquad> = new Map();
  public units: BattleUnit[] = [];
  private unitMap: Map<number, BattleUnit> = new Map();

  public readonly grid: SpatialHashGrid<BattleUnit>;
  private readonly nineCellBuf: BattleUnit[] = [];
  private readonly radiusBuf: BattleUnit[] = [];

  public readonly simRng: BattleRng;
  public readonly visualRng: BattleRng;
  public readonly events: BattleEventBus;
  public readonly camera: BattleCamera;
  public readonly clock: FixedTimestepClock;

  private readonly headless: boolean;
  private renderer: IBattleRenderer | null;
  private detachAudio: (() => void) | null = null;

  private projectiles: Projectile[] = [];
  private groundArrows: GroundArrow[] = [];
  private groundArrowCursor = 0;
  private slashArcs: SlashArc[] = [];
  private particles: Particle[] = [];
  private effects: VisualEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private activeZones: ActiveStratagemZone[] = [];
  private speechBubbles: SpeechBubble[] = [];
  private breakStamps: BreakStamp[] = [];
  private wipedSquadIds: Set<string> = new Set();
  public feedMessages: string[] = [];
  public playerOnLeft = true;

  private nextUid = 1;
  public elapsedSec = 0;
  public animClock = 0;
  public timeLimitSec = 180;
  public speedMultiplier = 1;
  public paused = false;
  public autoPausedByVisibility = false;
  public finished = false;
  public result: BattleResult | null = null;

  public baguaPoints = 16;
  public maxBaguaPoints = 36;
  public stratagemCooldowns: Record<string, number> = {};
  private stratagemLevels: Record<string, number> = {};
  private equippedStratagems: string[] = [];
  public autoCast = false;
  private autoCastTimer = 0;
  private cityId: string | null = null;

  public selectedStratagemId: string | null = null;
  public hoverWorldX = WORLD_W / 2;
  public hoverWorldY = WORLD_H / 2;

  private playerTotal = 0;
  private enemyTotal = 0;
  private heroStats: BattleResult['heroStats'] = {};
  private rewards = { gold: 15000, wood: 9000, stone: 5000, iron: 2500, exp: 320 };

  public get camX(): number {
    return this.camera.x;
  }
  public set camX(v: number) {
    this.camera.x = v;
  }

  public get camY(): number {
    return this.camera.y;
  }
  public set camY(v: number) {
    this.camera.y = v;
  }

  public get zoom(): number {
    return this.camera.zoom;
  }
  public set zoom(v: number) {
    this.camera.zoom = v;
  }

  constructor(options: BattleEngineOptions = {}) {
    this.headless = Boolean(options.headless);
    this.simRng = new BattleRng(options.seed);
    this.visualRng = new BattleRng((this.simRng.getSeed() ^ 0x51f15e5) >>> 0);
    this.events = createBattleEventBus();
    this.camera = new BattleCamera(WORLD_W, WORLD_H, 0.78);
    this.clock = new FixedTimestepClock();
    this.grid = new SpatialHashGrid<BattleUnit>(WORLD_W, WORLD_H, GRID_CELL_SIZE);

    if (this.headless) {
      this.renderer = options.renderer ?? null;
    } else {
      this.renderer = options.renderer ?? new Canvas2DBattleRenderer();
      preloadHeroSprites();
      this.detachAudio = attachBattleAudio(this.events, undefined, WORLD_W);
    }
  }

  public dispose(): void {
    if (this.detachAudio) {
      this.detachAudio();
      this.detachAudio = null;
    }
    this.events.clear();
    this.renderer?.dispose?.();
  }

  /** 触发镜头震动（带指数衰减）与 40ms 顿帧（Hitstop） */
  public triggerImpactFeedback(intensity: number, durationSec: number, withHitstop = true) {
    if (withHitstop) {
      this.camera.triggerHitstop(0.04, this.animClock, 0.32);
    }
    this.camera.triggerShake(intensity, durationSec);
  }

  private pushFeed(msg: string) {
    this.feedMessages = [msg, ...this.feedMessages].slice(0, 4);
  }

  public initBattle(
    playerState: PlayerState,
    enemySpecs: EnemyUnitSpec[],
    cityId: string | null,
    cityRewards?: { gold: number; wood: number; stone: number; iron: number; soulStones?: number; expPills?: number },
    playerOnLeft = true
  ) {
    this.playerOnLeft = playerOnLeft;
    this.squads = [];
    this.squadMap.clear();
    this.units = [];
    this.unitMap.clear();
    this.grid.clear();
    this.projectiles = [];
    this.groundArrows = [];
    this.groundArrowCursor = 0;
    this.slashArcs = [];
    this.particles = [];
    this.effects = [];
    this.floatingTexts = [];
    this.activeZones = [];
    this.speechBubbles = [];
    this.breakStamps = [];
    this.wipedSquadIds.clear();
    this.feedMessages = [];
    this.nextUid = 1;
    this.elapsedSec = 0;
    this.animClock = 0;
    this.clock.reset();
    this.simRng.reset();
    this.visualRng.reset();
    this.camera.reset(WORLD_W / 2, WORLD_H / 2, 0.76);
    this.finished = false;
    this.result = null;
    this.paused = false;
    this.autoPausedByVisibility = false;
    this.cityId = cityId;
    this.heroStats = {};
    this.stratagemCooldowns = {};
    this.stratagemLevels = { ...playerState.stratagemLevels };
    this.equippedStratagems = [...(playerState.equippedStratagems || [])];
    this.autoCastTimer = 0;
    this.maxBaguaPoints = getMaxBaguaPoints(
      playerState.buildings.stratagemHall,
      playerState.buildings.baguaAltar || 1
    );
    this.baguaPoints = Math.min(
      this.maxBaguaPoints,
      16 + playerState.buildings.stratagemHall * 2 + (playerState.buildings.baguaAltar || 1) * 2
    );
    this.selectedStratagemId = null;

    if (cityRewards) {
      this.rewards = {
        gold: cityRewards.gold,
        wood: cityRewards.wood,
        stone: cityRewards.stone,
        iron: cityRewards.iron,
        exp: Math.round(cityRewards.gold * 0.015),
        ...(cityRewards.soulStones ? { soulStones: cityRewards.soulStones } : { soulStones: 8 }),
        ...(cityRewards.expPills ? { expPills: cityRewards.expPills } : { expPills: 4 }),
      } as typeof this.rewards;
    } else {
      this.rewards = { gold: 18000, wood: 11000, stone: 6000, iron: 3500, exp: 340, soulStones: 8, expPills: 4 } as typeof this.rewards;
    }

    const playerMeleeByRow = [0, 0, 0, 0, 0];
    for (const slot of playerState.formation) {
      const h = playerState.heroes[slot.heroId];
      if (!h) continue;
      const tr = TROOPS[h.troopId] || TROOPS[HERO_TEMPLATES[h.templateId].defaultTroopId];
      if (tr.range < 60) playerMeleeByRow[slot.row]++;
    }

    const enemyMeleeByRow = [0, 0, 0, 0, 0];
    for (const e of enemySpecs) {
      const tr = TROOPS[e.troopId];
      if (tr && tr.range < 60) enemyMeleeByRow[e.row]++;
    }

    let totalStartRagePct = 0;
    for (const slot of playerState.formation) {
      const owned = playerState.heroes[slot.heroId];
      if (!owned) continue;
      const tpl = HERO_TEMPLATES[owned.templateId];
      if (!tpl) continue;
      const troopLv = getTroopLevelForCategory(playerState, tpl.category);
      const troop = TROOPS[owned.troopId] || TROOPS[tpl.defaultTroopId];
      const computed = computeHeroStats(
        owned,
        troopLv,
        playerState.legionTechLv || 0,
        playerState.squadSizeTechLv ?? 1,
        playerState
      );
      const talBonuses = getHeroTalismanBonuses(playerState, owned.templateId);
      totalStartRagePct += talBonuses.startRagePct;
      this.spawnSquad({
        side: 'player',
        slot,
        tpl,
        troop,
        heroHp: computed.hp,
        heroAtk: computed.atk,
        heroDef: computed.def,
        heroDodge: computed.dodge,
        heroCrit: computed.crit,
        heroSpd: computed.spd,
        soldierCount: computed.soldierCount,
        troopLevel: troopLv,
        troopHpPct: computed.troopHpPct,
        troopAtkPct: computed.troopAtkPct,
        isSoloLane: playerMeleeByRow[slot.row] === 1,
        skillLevel: owned.skillLevel || 1,
        cavChargeDmg: talBonuses.cavChargeDmg,
        cavMoveSpeedPct: talBonuses.cavMoveSpeedPct,
        arrowReflectChance: talBonuses.arrowReflectChance,
        lifestealPct: talBonuses.lifestealPct,
        archerDmgPct: talBonuses.archerDmgPct,
        skillCooldownPct: talBonuses.skillCooldownPct,
      });
    }

    const cappedStartRagePct = Math.min(60, totalStartRagePct);
    if (cappedStartRagePct > 0) {
      this.baguaPoints = Math.min(
        this.maxBaguaPoints,
        this.baguaPoints * (1 + cappedStartRagePct / 100)
      );
    }

    enemySpecs.forEach((spec, idx) => {
      const tpl = HERO_TEMPLATES[spec.heroId];
      if (!tpl) return;
      const troop = TROOPS[spec.troopId] || TROOPS[tpl.defaultTroopId];
      const fakeOwned: OwnedHero = {
        templateId: spec.heroId,
        level: spec.level,
        exp: 0,
        stars: spec.level >= 15 ? 3 : spec.level >= 9 ? 2 : 1,
        troopId: troop.id,
        troopLevel: Math.max(1, Math.floor(spec.level / 2)),
        equipment: {},
      };
      const computed = computeHeroStats(fakeOwned, fakeOwned.troopLevel);
      const soldierCount = getSquadSoldierCount(spec.level, fakeOwned.stars, fakeOwned.troopLevel);
      this.spawnSquad({
        side: 'enemy',
        slot: { heroId: `${spec.heroId}_e${idx}`, row: spec.row, col: spec.col },
        tpl,
        troop,
        heroHp: Math.round(computed.hp * 0.92),
        heroAtk: Math.round(computed.atk * 0.88),
        heroDef: computed.def,
        heroDodge: computed.dodge,
        heroCrit: computed.crit,
        heroSpd: computed.spd,
        soldierCount,
        troopLevel: fakeOwned.troopLevel,
        troopHpPct: 0,
        troopAtkPct: 0,
        isSoloLane: enemyMeleeByRow[spec.row] === 1,
      });
    });

    this.playerTotal = 0;
    this.enemyTotal = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].side === 'player') this.playerTotal++;
      else this.enemyTotal++;
    }

    this.camera.reset(WORLD_W / 2, WORLD_H / 2, 0.76);

    this.events.emit('battle:start', {
      playerTotal: this.playerTotal,
      enemyTotal: this.enemyTotal,
      cityId,
      seed: this.simRng.getSeed(),
    });
  }

  private getMeleeTimings(troop: TroopDef, isHero: boolean) {
    // 严格遵守规范：前摇 80~120ms，爆发 50~80ms，后摇 150ms
    const isFast = troop.category === 'cavalry' || troop.id === 'infantry_xianzhen';
    const isHeavy = troop.category === 'shield' || troop.id === 'spear_daji';
    return {
      windupDur: isFast ? 0.085 : isHeavy || isHero ? 0.112 : 0.096,
      strikeDur: isFast ? 0.055 : isHero ? 0.072 : 0.064,
      recoverDur: 0.15,
    };
  }

  private spawnSquad(params: {
    side: 'player' | 'enemy';
    slot: FormationSlot;
    tpl: HeroTemplate;
    troop: TroopDef;
    heroHp: number;
    heroAtk: number;
    heroDef: number;
    heroDodge: number;
    heroCrit: number;
    heroSpd: number;
    soldierCount: number;
    troopLevel: number;
    troopHpPct: number;
    troopAtkPct: number;
    isSoloLane: boolean;
    skillLevel?: number;
    cavChargeDmg?: number;
    cavMoveSpeedPct?: number;
    arrowReflectChance?: number;
    lifestealPct?: number;
    archerDmgPct?: number;
    skillCooldownPct?: number;
  }) {
    const { side, slot, tpl, troop } = params;
    const skillLevel = params.skillLevel ?? 1;
    const cavChargeDmg = params.cavChargeDmg ?? 0;
    const cavMoveSpeedPct = params.cavMoveSpeedPct ?? 0;
    const arrowReflectChance = params.arrowReflectChance ?? 0;
    const lifestealPct = params.lifestealPct ?? 0;
    const archerDmgPct = params.archerDmgPct ?? 0;
    const skillCooldownPct = params.skillCooldownPct ?? 0;
    const isCavalryType = troop.category === 'cavalry' || troop.category === 'horsearcher';
    const cavSpdMult = isCavalryType ? 1 + cavMoveSpeedPct / 100 : 1;
    const cdScale = Math.max(0.4, 1 - skillCooldownPct / 100);
    const squadId = `${side}_${slot.heroId}_${slot.row}_${slot.col}`;

    const colSpacing = 92;
    const rowSpacing = 128;
    const centerY = 192 + slot.row * rowSpacing;
    const isLeftArmy = this.playerOnLeft ? side === 'player' : side === 'enemy';
    const centerX = isLeftArmy ? 780 - slot.col * colSpacing : 1020 + slot.col * colSpacing;
    const facingRight = isLeftArmy;

    const heroTimings = this.getMeleeTimings(troop, true);
    const soldierTimings = this.getMeleeTimings(troop, false);

    const heroOffsetX = isLeftArmy ? 28 : -28;
    const heroUid = this.nextUid++;
    const heroUnit: BattleUnit = {
      uid: heroUid,
      squadId,
      heroId: tpl.id,
      side,
      isHero: true,
      tpl,
      troop,
      row: slot.row,
      slotOffsetX: heroOffsetX,
      slotOffsetY: 0,
      x: centerX + heroOffsetX,
      y: centerY,
      vx: 0,
      vy: 0,
      kbVx: 0,
      kbVy: 0,
      hp: params.heroHp,
      maxHp: params.heroHp,
      atk: params.heroAtk,
      def: params.heroDef,
      baseDef: params.heroDef,
      dodge: params.heroDodge,
      crit: params.heroCrit,
      speed: troop.speed * 1.04 * cavSpdMult,
      range: troop.range + 6,
      attackInterval: Math.max(0.55, 1.0 / params.heroSpd),
      attackTimer: this.simRng.next() * 0.35,
      attackCount: 0,
      skillCdTimer: tpl.activeSkill.triggerType === 'cooldown' ? tpl.activeSkill.triggerValue * cdScale * 0.6 : 0,
      targetUid: null,
      retargetTimer: 0,
      facingRight,
      isMoving: false,
      phase: this.visualRng.next() * Math.PI * 2,
      hitFlashTimer: 0,
      dustTimer: this.visualRng.next() * 0.1,
      meleeElapsed: 0,
      windupDur: heroTimings.windupDur,
      strikeDur: heroTimings.strikeDur,
      recoverDur: heroTimings.recoverDur,
      strikeHitApplied: false,
      meleeTargetUid: null,
      alive: true,
      firstStrikeDone: false,
      kills: 0,
      stunTimer: 0,
      charmTimer: 0,
      rootTimer: 0,
      polymorphTimer: 0,
      spdBuffTimer: 0,
      spdBuffAmt: 0,
      atkBuffTimer: 0,
      atkBuffAmt: 0,
      atkDebuffTimer: 0,
      antiHealTimer: 0,
      skillDmgRedTimer: 0,
      reflectTimer: 0,
      reflectRatio: 0,
      rangedImmuneTimer: 0,
      isSoloLane: params.isSoloLane,
      skillLevel,
      cavChargeDmg,
      cavMoveSpeedPct,
      arrowReflectChance,
      lifestealPct,
      archerDmgPct,
      skillCooldownPct,
    };

    this.units.push(heroUnit);
    this.unitMap.set(heroUid, heroUnit);

    this.heroStats[squadId] = {
      heroId: tpl.id,
      name: tpl.name,
      side,
      damage: 0,
      heal: 0,
      kills: 0,
      alive: true,
    };

    const troopScale = 1 + (params.troopLevel - 1) * 0.14;
    const sHp = Math.round(troop.hp * troopScale * (1 + params.troopHpPct));
    const sAtk = Math.round(troop.atk * troopScale * (1 + params.troopAtkPct));
    const sDef = Math.round(troop.def * (1 + (params.troopLevel - 1) * 0.08));

    const soldiers: BattleUnit[] = [];
    const rowsInSquad = 5;
    const count = Math.max(10, Math.min(30, params.soldierCount));
    const maxCols = Math.ceil(count / rowsInSquad);
    for (let i = 0; i < count; i++) {
      const rankCol = Math.floor(i / rowsInSquad);
      const rankRow = i % rowsInSquad;
      const offX = (rankCol - (maxCols - 1) / 2) * 14 * (isLeftArmy ? -1 : 1);
      const offY = (rankRow - (rowsInSquad - 1) / 2) * 15;
      const uid = this.nextUid++;
      const sUnit: BattleUnit = {
        uid,
        squadId,
        heroId: tpl.id,
        side,
        isHero: false,
        tpl,
        troop,
        row: slot.row,
        slotOffsetX: offX,
        slotOffsetY: offY,
        x: centerX + offX + (this.simRng.next() - 0.5) * 2,
        y: centerY + offY + (this.simRng.next() - 0.5) * 2,
        vx: 0,
        vy: 0,
        kbVx: 0,
        kbVy: 0,
        hp: sHp,
        maxHp: sHp,
        atk: sAtk,
        def: sDef,
        baseDef: sDef,
        dodge: 4,
        crit: 6,
        speed: troop.speed * cavSpdMult,
        range: troop.range,
        attackInterval: troop.attackInterval,
        attackTimer: this.simRng.next() * troop.attackInterval,
        attackCount: 0,
        skillCdTimer: 0,
        targetUid: null,
        retargetTimer: this.simRng.next() * 0.2,
        facingRight,
        isMoving: false,
        phase: this.visualRng.next() * Math.PI * 2, // 错峰随机相位！
        hitFlashTimer: 0,
        dustTimer: this.visualRng.next() * 0.12,
        meleeElapsed: 0,
        windupDur: soldierTimings.windupDur,
        strikeDur: soldierTimings.strikeDur,
        recoverDur: soldierTimings.recoverDur,
        strikeHitApplied: false,
        meleeTargetUid: null,
        alive: true,
        firstStrikeDone: false,
        kills: 0,
        stunTimer: 0,
        charmTimer: 0,
        rootTimer: 0,
        polymorphTimer: 0,
        spdBuffTimer: 0,
        spdBuffAmt: 0,
        atkBuffTimer: 0,
        atkBuffAmt: 0,
        atkDebuffTimer: 0,
        antiHealTimer: 0,
        skillDmgRedTimer: 0,
        reflectTimer: 0,
        reflectRatio: 0,
        rangedImmuneTimer: 0,
        isSoloLane: params.isSoloLane,
        skillLevel: 1,
        cavChargeDmg,
        cavMoveSpeedPct,
        arrowReflectChance,
        lifestealPct,
        archerDmgPct,
        skillCooldownPct: 0,
      };
      soldiers.push(sUnit);
      this.units.push(sUnit);
      this.unitMap.set(uid, sUnit);
    }

    const squad: BattleSquad = {
      id: squadId,
      side,
      heroId: tpl.id,
      tpl,
      troop,
      row: slot.row,
      col: slot.col,
      anchorX: centerX,
      anchorY: centerY,
      cx: centerX,
      cy: centerY,
      heroUnit,
      soldiers,
      units: [heroUnit, ...soldiers],
      aliveCount: 1 + soldiers.length,
      aliveSoldiers: soldiers.length,
      targetSquadId: null,
      retargetTimer: 0,
      engagedByCount: 0,
      isSoloLane: params.isSoloLane,
      cavMoveSpeedPct,
    };

    this.squads.push(squad);
    this.squadMap.set(squadId, squad);
  }

  private pushFloatingText(params: {
    x: number;
    y: number;
    text: string;
    color: string;
    size: number;
    isCrit?: boolean;
    isBanner?: boolean;
    duration?: number;
  }) {
    if (this.headless) return;
    if (this.floatingTexts.length >= 90 && !params.isBanner && !params.isCrit) return;
    const dur = params.duration ?? (params.isBanner ? 1.55 : params.isCrit ? 0.92 : 0.72);
    this.floatingTexts.push({
      x: params.x,
      y: params.y,
      // 伤害飘字抛物线弹跳弹出；技能横幅平稳上升
      vx: params.isBanner ? 0 : (this.visualRng.next() - 0.5) * 78,
      vy: params.isBanner ? -24 : params.isCrit ? -185 : -138,
      gravity: params.isBanner ? 0 : 420,
      text: params.text,
      color: params.color,
      size: params.size,
      isCrit: params.isCrit,
      isBanner: params.isBanner,
      timer: dur,
      maxTimer: dur,
    });
  }

  /** 命中点爆出 4~8 个小火花粒子 */
  private spawnHitSparks(x: number, y: number, count: number, color: string) {
    if (this.headless || this.particles.length > 380) return;
    for (let i = 0; i < count; i++) {
      const ang = this.visualRng.next() * Math.PI * 2;
      const spd = 55 + this.visualRng.next() * 125;
      const dur = 0.22 + this.visualRng.next() * 0.16;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        gravity: 340,
        size: 2.2 + this.visualRng.next() * 2.2,
        color: i % 2 === 0 ? '#ffffff' : color,
        kind: 'spark',
        timer: dur,
        maxTimer: dur,
      });
    }
  }

  /** 骑兵移动时脚下定期生成淡出尘土粒子 */
  private spawnCavalryDust(x: number, y: number) {
    if (this.headless || this.particles.length > 380) return;
    const dur = 0.38 + this.visualRng.next() * 0.18;
    this.particles.push({
      x: x + (this.visualRng.next() - 0.5) * 8,
      y: y + 2,
      vx: (this.visualRng.next() - 0.5) * 18,
      vy: -8 - this.visualRng.next() * 12,
      gravity: -10,
      size: 4.5 + this.visualRng.next() * 3.5,
      color: '#cbb682',
      kind: 'dust',
      timer: dur,
      maxTimer: dur,
    });
  }

  public setAutoCast(v: boolean) {
    this.autoCast = v;
    if (v) {
      this.autoCastTimer = Math.min(this.autoCastTimer, 0.2);
    }
  }

  private tryAutoCastStratagem() {
    if (this.finished || this.paused || this.equippedStratagems.length === 0) return;

    for (let i = 0; i < this.equippedStratagems.length; i++) {
      const sid = this.equippedStratagems[i];
      const def = STRATAGEM_MAP[sid];
      if (!def) continue;
      const cd = this.stratagemCooldowns[sid] || 0;
      if (cd > 0 || this.baguaPoints < def.cost) continue;

      if (def.targetSide === 'ally') {
        let lowestHero: BattleUnit | null = null;
        let lowestRatio = Infinity;
        for (let s = 0; s < this.squads.length; s++) {
          const sq = this.squads[s];
          if (sq.side !== 'player' || !sq.heroUnit.alive) continue;
          const ratio = sq.heroUnit.hp / Math.max(1, sq.heroUnit.maxHp);
          if (ratio < lowestRatio) {
            lowestRatio = ratio;
            lowestHero = sq.heroUnit;
          }
        }
        if (!lowestHero) continue;
        // 治疗类计略在全员满血时不浪费释放，等友军受伤再自动奶
        if (sid === 'huatuoshenfang' && lowestRatio >= 0.88) continue;
        this.castStratagem(sid, lowestHero.x, lowestHero.y);
        return;
      } else {
        // 敌方目标计略：寻找射程半径内敌军最密集的聚类中心
        let bestX = WORLD_W / 2;
        let bestY = WORLD_H / 2;
        let bestScore = 0;
        for (let s = 0; s < this.squads.length; s++) {
          const sq = this.squads[s];
          if (sq.side !== 'enemy' || sq.aliveCount === 0) continue;
          const n = this.grid.queryRadius(sq.cx, sq.cy, def.radius, this.radiusBuf);
          let score = 0;
          for (let k = 0; k < n; k++) {
            const u = this.radiusBuf[k];
            if (u.alive && u.side === 'enemy') {
              score += u.isHero ? 3 : 1;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestX = sq.cx;
            bestY = sq.cy;
          }
        }
        if (bestScore > 0) {
          this.castStratagem(sid, bestX, bestY);
          return;
        }
      }
    }
  }

  public castStratagem(stratagemId: string, worldX: number, worldY: number): boolean {
    if (this.finished || this.paused) return false;
    const def = STRATAGEM_MAP[stratagemId];
    if (!def) return false;
    const cd = this.stratagemCooldowns[stratagemId] || 0;
    if (cd > 0 || this.baguaPoints < def.cost) return false;

    const lv = this.stratagemLevels[stratagemId] || 1;
    this.baguaPoints -= def.cost;
    this.stratagemCooldowns[stratagemId] = def.cooldown;
    this.selectedStratagemId = null;

    this.events.emit('stratagem:cast', {
      stratagemId,
      name: def.name,
      level: lv,
      radius: def.radius,
      x: worldX,
      y: worldY,
    });
    this.triggerImpactFeedback(7.5, 0.22, false);
    this.pushFeed(`使用了计略${def.name}`);

    this.pushFloatingText({
      x: worldX,
      y: worldY - 40,
      text: `【${def.name}】`,
      color: '#ffe87c',
      size: 24,
      isBanner: true,
      duration: 1.8,
    });

    const duration =
      stratagemId === 'meirenji' || stratagemId === 'huanbingzhiji' || stratagemId === 'caochuanjiejian'
        ? def.basePower + (lv - 1) * def.perLevelPower
        : def.duration;

    const hitCount = this.grid.queryRadius(worldX, worldY, def.radius, this.radiusBuf);
    let applied = 0;

    if (stratagemId === 'jiedongfeng' || stratagemId === 'huatuoshenfang') {
      this.activeZones.push({
        id: stratagemId,
        x: worldX,
        y: worldY,
        radius: def.radius,
        level: lv,
        timer: duration,
        tickAccum: 0.99,
      });
      if (!this.headless) {
        this.effects.push({
          x: worldX,
          y: worldY,
          radius: def.radius,
          color: def.color,
          kind: stratagemId === 'jiedongfeng' ? 'wind' : 'heal',
          timer: duration,
          maxTimer: duration,
        });
      }
      return true;
    }

    for (let i = 0; i < hitCount && applied < def.maxTargets; i++) {
      const u = this.radiusBuf[i];
      if (!u.alive) continue;
      if (def.targetSide === 'enemy' && u.side !== 'enemy') continue;
      if (def.targetSide === 'ally' && u.side !== 'player') continue;
      if ((stratagemId === 'meirenji' || stratagemId === 'jijiangfa') && !u.isHero) continue;

      applied++;
      if (stratagemId === 'meirenji') {
        u.charmTimer = Math.max(u.charmTimer, duration);
      } else if (stratagemId === 'huanbingzhiji') {
        u.rootTimer = Math.max(u.rootTimer, duration);
      } else if (stratagemId === 'jijiangfa') {
        const boost = (def.basePower + (lv - 1) * def.perLevelPower) / 100;
        u.spdBuffTimer = Math.max(u.spdBuffTimer, duration);
        u.spdBuffAmt = Math.max(u.spdBuffAmt, boost);
      } else if (stratagemId === 'jiangjijiuji') {
        const ratio = (def.basePower + (lv - 1) * def.perLevelPower) / 100;
        u.reflectTimer = Math.max(u.reflectTimer, duration);
        u.reflectRatio = Math.max(u.reflectRatio, ratio);
      } else if (stratagemId === 'caochuanjiejian') {
        u.rangedImmuneTimer = Math.max(u.rangedImmuneTimer, duration);
      }
    }

    if (!this.headless) {
      this.effects.push({
        x: worldX,
        y: worldY,
        radius: def.radius,
        color: def.color,
        kind: STRATAGEM_FX_KIND_MAP[stratagemId] || 'ring',
        timer: stratagemId === 'jijiangfa' ? 1.8 : duration,
        maxTimer: stratagemId === 'jijiangfa' ? 1.8 : duration,
      });
    }

    return true;
  }

  public step(rawDt: number) {
    if (this.paused || this.autoPausedByVisibility || this.finished) return;

    const clampedRaw = Math.min(MAX_FRAME_DT, Math.max(0, rawDt));

    // 40ms 顿帧（Hitstop）：冻结战场逻辑与骨骼时间 40ms，同时继续衰减震动偏移
    if (this.camera.hitstopTimer > 0) {
      this.camera.updatePresentation(clampedRaw, this.visualRng);
      return;
    }

    this.camera.updatePresentation(clampedRaw, this.visualRng);

    this.clock.advance(clampedRaw, this.speedMultiplier, (fixedDt) => {
      if (!this.finished) {
        this.stepSimulation(fixedDt);
      }
    });
  }

  private stepSimulation(dt: number) {
    this.elapsedSec += dt;
    this.animClock += dt;

    this.baguaPoints = Math.min(this.maxBaguaPoints, this.baguaPoints + dt * 1.25);

    for (const k in this.stratagemCooldowns) {
      if (this.stratagemCooldowns[k] > 0) {
        this.stratagemCooldowns[k] = Math.max(0, this.stratagemCooldowns[k] - dt);
      }
    }

    if (this.autoCast && this.equippedStratagems.length > 0) {
      this.autoCastTimer -= dt;
      if (this.autoCastTimer <= 0) {
        this.autoCastTimer = 1.2;
        this.tryAutoCastStratagem();
      }
    }

    // ==================== 阶段 1：单趟 O(N) 注册 64x64 空间哈希网格 + 更新方阵质心 ====================
    this.grid.clear();
    for (let s = 0; s < this.squads.length; s++) {
      const sq = this.squads[s];
      let sumX = 0;
      let sumY = 0;
      let aliveCnt = 0;
      let aliveSoldiers = 0;
      for (let i = 0; i < sq.units.length; i++) {
        const u = sq.units[i];
        if (!u.alive) continue;
        this.grid.insert(u);
        sumX += u.x;
        sumY += u.y;
        aliveCnt++;
        if (!u.isHero) aliveSoldiers++;
      }
      sq.aliveCount = aliveCnt;
      sq.aliveSoldiers = aliveSoldiers;
      if (aliveCnt > 0) {
        sq.cx = sumX / aliveCnt;
        sq.cy = sumY / aliveCnt;
      } else if (!this.wipedSquadIds.has(sq.id)) {
        this.wipedSquadIds.add(sq.id);
        if (!this.headless) {
          this.breakStamps.push({ x: sq.cx, y: sq.cy - 18, timer: 1.45, maxTimer: 1.45 });
        }
        this.pushFeed(`${sq.side === 'enemy' ? '敌军' : '我军'}${sq.tpl.name}部队被击溃`);
        this.events.emit('squad:wiped', {
          squadId: sq.id,
          heroId: sq.heroId,
          side: sq.side,
          x: sq.cx,
          y: sq.cy,
        });
      }
      sq.engagedByCount = 0;
    }

    let playerAlive = 0;
    let enemyAlive = 0;
    for (let s = 0; s < this.squads.length; s++) {
      const sq = this.squads[s];
      if (sq.side === 'player') playerAlive += sq.aliveCount;
      else enemyAlive += sq.aliveCount;
    }

    if (playerAlive === 0 || enemyAlive === 0 || this.elapsedSec >= this.timeLimitSec) {
      this.finishBattle(playerAlive, enemyAlive);
      return;
    }

    // ==================== 阶段 2：宏观方阵层 AI ====================
    this.updateSquadMacroTargets(dt);

    // ==================== 阶段 3：持续型计略区域 ====================
    for (let i = this.activeZones.length - 1; i >= 0; i--) {
      const z = this.activeZones[i];
      z.timer -= dt;
      z.tickAccum += dt;
      if (z.tickAccum >= 1.0) {
        z.tickAccum -= 1.0;
        const def = STRATAGEM_MAP[z.id];
        const power = def.basePower + (z.level - 1) * def.perLevelPower;
        const n = this.grid.queryRadius(z.x, z.y, z.radius, this.radiusBuf);
        let hit = 0;
        for (let k = 0; k < n && hit < def.maxTargets; k++) {
          const u = this.radiusBuf[k];
          if (!u.alive) continue;
          if (z.id === 'jiedongfeng' && u.side !== 'enemy') continue;
          if (z.id === 'huatuoshenfang' && u.side !== 'player') continue;
          hit++;
          if (z.id === 'jiedongfeng') {
            this.applyDamage(null, u, power, true, false, 'magic');
          } else {
            this.applyHeal(null, u, power);
          }
        }
      }
      if (z.timer <= 0) swapRemove(this.activeZones, i);
    }

    // ==================== 阶段 4：微观士兵层（三段近战 + 击退阻尼 + Boids + 骑兵扬尘） ====================
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) continue;
      const sq = this.squadMap.get(u.squadId)!;

      // 60ms 受击纯白高亮倒计时
      if (u.hitFlashTimer > 0) u.hitFlashTimer = Math.max(0, u.hitFlashTimer - dt);
      if (u.stunTimer > 0) u.stunTimer = Math.max(0, u.stunTimer - dt);
      if (u.charmTimer > 0) u.charmTimer = Math.max(0, u.charmTimer - dt);
      if (u.rootTimer > 0) u.rootTimer = Math.max(0, u.rootTimer - dt);
      if (u.polymorphTimer > 0) u.polymorphTimer = Math.max(0, u.polymorphTimer - dt);
      if (u.spdBuffTimer > 0) u.spdBuffTimer = Math.max(0, u.spdBuffTimer - dt);
      if (u.atkBuffTimer > 0) u.atkBuffTimer = Math.max(0, u.atkBuffTimer - dt);
      if (u.atkDebuffTimer > 0) u.atkDebuffTimer = Math.max(0, u.atkDebuffTimer - dt);
      if (u.antiHealTimer > 0) u.antiHealTimer = Math.max(0, u.antiHealTimer - dt);
      if (u.skillDmgRedTimer > 0) u.skillDmgRedTimer = Math.max(0, u.skillDmgRedTimer - dt);
      if (u.reflectTimer > 0) u.reflectTimer = Math.max(0, u.reflectTimer - dt);
      if (u.rangedImmuneTimer > 0) u.rangedImmuneTimer = Math.max(0, u.rangedImmuneTimer - dt);

      // 优先结算瞬时受击击退阻尼（帧率无关指数衰减）
      if (Math.abs(u.kbVx) > 0.5 || Math.abs(u.kbVy) > 0.5) {
        u.x = Math.max(85, Math.min(WORLD_W - 85, u.x + u.kbVx * dt));
        u.y = Math.max(100, Math.min(WORLD_H - 90, u.y + u.kbVy * dt));
        u.kbVx = dampVelocity(u.kbVx, 0.85, dt);
        u.kbVy = dampVelocity(u.kbVy, 0.85, dt);
      } else {
        u.kbVx = 0;
        u.kbVy = 0;
      }

      if (u.isHero && u.troop.id === 'shield_baier') {
        u.def = Math.round(u.baseDef * (1 + sq.aliveSoldiers * 0.03));
      }

      if (u.stunTimer > 0 || u.charmTimer > 0 || u.polymorphTimer > 0) {
        u.vx = dampVelocity(u.vx, 0.8, dt);
        u.vy = dampVelocity(u.vy, 0.8, dt);
        u.isMoving = false;
        u.meleeElapsed = 0;
        continue;
      }

      // 推进三段式近战动作状态机：前摇(80~120ms) -> 爆发(50~80ms 触发半月刀光与命中) -> 后摇(150ms)
      if (u.meleeElapsed > 0) {
        const spdMult = u.spdBuffTimer > 0 ? 1 + u.spdBuffAmt * 0.5 : 1;
        u.meleeElapsed += dt * spdMult;
        const totalMelee = u.windupDur + u.strikeDur + u.recoverDur;

        // 刚跨过前摇进入【阶段 2：爆发】的精确瞬间：生成程序化半月形刀光弧线并结算命中！
        if (!u.strikeHitApplied && u.meleeElapsed >= u.windupDur) {
          u.strikeHitApplied = true;
          this.executeMeleeStrikeImpact(u, sq.aliveSoldiers);
        }

        if (u.meleeElapsed >= totalMelee) {
          u.meleeElapsed = 0;
          u.strikeHitApplied = false;
          u.meleeTargetUid = null;
        }
      }

      if (u.isHero && u.tpl.activeSkill.triggerType === 'cooldown') {
        u.skillCdTimer -= dt;
        if (u.skillCdTimer <= 0) {
          const cdScale = Math.max(0.4, 1 - u.skillCooldownPct / 100);
          u.skillCdTimer = u.tpl.activeSkill.triggerValue * cdScale;
          this.triggerHeroSkill(u, sq.aliveSoldiers);
        }
      }

      // 攻击冷却无论是否在射程内均持续回复至 0，避免被挤出 1~2px 就重置等待整轮攻击间隔
      const atkSpdMult = u.spdBuffTimer > 0 ? 1 + u.spdBuffAmt : 1;
      if (u.attackTimer > 0) {
        u.attackTimer = Math.max(0, u.attackTimer - dt * atkSpdMult);
      }

      // --- 严格只查周围 9 宫格完成索敌与 Boids 软分离计算 ---
      const neighborCount = this.grid.queryNineCells(u.x, u.y, this.nineCellBuf);
      let sepX = 0;
      let sepY = 0;
      let localTarget: BattleUnit | null = null;
      let localBestDist2 = Infinity;
      let localEnemyTarget: BattleUnit | null = null;
      let localEnemyBestDist2 = Infinity;
      const wantAlly = u.troop.ai === 'heal_lowest';

      for (let k = 0; k < neighborCount; k++) {
        const other = this.nineCellBuf[k];
        if (other.uid === u.uid || !other.alive) continue;

        const dx = u.x - other.x;
        const dy = u.y - other.y;
        const d2 = dx * dx + dy * dy;

        if (other.side === u.side) {
          const desiredGap = (u.isHero ? 18 : 13) + (other.isHero ? 8 : 5);
          if (d2 < desiredGap * desiredGap && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const strength = (desiredGap - d) / desiredGap;
            sepX += (dx / d) * strength * 1.1;
            sepY += (dy / d) * strength * 1.1;
          }
          if (wantAlly && other.hp < other.maxHp) {
            const hpWeight = (other.hp / other.maxHp) * 9000;
            if (d2 + hpWeight < localBestDist2) {
              localBestDist2 = d2 + hpWeight;
              localTarget = other;
            }
          }
        } else {
          const enemyGap = 12;
          if (d2 < enemyGap * enemyGap && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const strength = ((enemyGap - d) / enemyGap) * 0.45;
            sepX += (dx / d) * strength;
            sepY += (dy / d) * strength;
          }
          if (d2 < localEnemyBestDist2) {
            localEnemyBestDist2 = d2;
            localEnemyTarget = other;
          }
          if (!wantAlly && d2 < localBestDist2) {
            localBestDist2 = d2;
            localTarget = other;
          }
        }
      }

      // 近战单位有效攻击触及半径略放宽，防止密集接战时二排士兵/主将被友军体积卡在 24px 外永不挥刀
      const effectiveRange = u.range <= 60 ? u.range + (u.isHero ? 14 : 10) : u.range;

      u.retargetTimer -= dt;
      let target = u.targetUid ? this.unitMap.get(u.targetUid) || null : null;
      if (target && !target.alive) target = null;
      // 医官原治疗目标已满血时立刻释放锁定，避免一直盯着满血友军发呆
      if (wantAlly && target && target.side === u.side && target.hp >= target.maxHp) {
        target = null;
        u.targetUid = null;
      }

      // 若原锁定目标已跑出攻击范围（或过远），允许立即就近切火，不等 retargetTimer 到期
      let targetDist = target ? Math.hypot(target.x - u.x, target.y - u.y) : Infinity;
      if (target && u.range <= 60 && targetDist > 160 && !localTarget) {
        target = null;
        u.targetUid = null;
        targetDist = Infinity;
      }

      if (localTarget && (!target || u.retargetTimer <= 0 || targetDist > effectiveRange)) {
        target = localTarget;
        u.targetUid = target.uid;
        u.retargetTimer = 0.22 + this.simRng.next() * 0.12;
        targetDist = Math.hypot(target.x - u.x, target.y - u.y);
      } else if ((!target || u.retargetTimer <= 0 || targetDist > effectiveRange) && u.range > GRID_CELL_SIZE) {
        const ranged = this.queryRangedTargetInGrid(u, wantAlly);
        if (ranged) {
          target = ranged;
          u.targetUid = target.uid;
          targetDist = Math.hypot(target.x - u.x, target.y - u.y);
        } else if (wantAlly) {
          // 无受伤友军可治疗时：自身受伤则自疗，否则对射程内敌军发起自卫法术攻击，防止医官站桩卡死
          if (u.hp < u.maxHp) {
            target = u;
            u.targetUid = u.uid;
            targetDist = 0;
          } else {
            const fallbackEnemy = localEnemyTarget || this.queryRangedTargetInGrid(u, false);
            target = fallbackEnemy;
            u.targetUid = target ? target.uid : null;
            targetDist = target ? Math.hypot(target.x - u.x, target.y - u.y) : Infinity;
          }
        } else {
          target = null;
          u.targetUid = null;
          targetDist = Infinity;
        }
        u.retargetTimer = 0.25 + this.simRng.next() * 0.12;
      }

      // 近战单位若 9 宫格内暂无敌人但所属方阵已锁定敌方方阵，兜底追踪目标方阵内最近的存活敌人，避免停在锚点发呆
      if (!target && !wantAlly && sq.targetSquadId) {
        const macroSq = this.squadMap.get(sq.targetSquadId);
        if (macroSq && macroSq.aliveCount > 0 && macroSq.side !== u.side) {
          let bestEnemy: BattleUnit | null = null;
          let bestD2 = Infinity;
          for (let m = 0; m < macroSq.units.length; m++) {
            const cand = macroSq.units[m];
            if (!cand.alive) continue;
            const d2 = (cand.x - u.x) * (cand.x - u.x) + (cand.y - u.y) * (cand.y - u.y);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestEnemy = cand;
            }
          }
          if (bestEnemy) {
            target = bestEnemy;
            targetDist = Math.sqrt(bestD2);
          }
        }
      }

      let inAttackRange = false;
      if (target && target.alive) {
        const tdx = target.x - u.x;
        if (targetDist <= effectiveRange) {
          inAttackRange = true;
          if (target.uid !== u.uid) {
            u.facingRight = tdx >= 0;
          }
        }
      }

      if (inAttackRange && target) {
        const softVx = sepX * u.speed * 0.26;
        const softVy = sepY * u.speed * 0.26;
        u.vx += (softVx - u.vx) * Math.min(1, dt * 8);
        u.vy += (softVy - u.vy) * Math.min(1, dt * 8);
        if (u.rootTimer <= 0) {
          const nextX = Math.max(85, Math.min(WORLD_W - 85, u.x + u.vx * dt));
          const nextY = Math.max(100, Math.min(WORLD_H - 90, u.y + u.vy * dt));
          // 不允许友军软分离把自己推离有效攻击射程外
          if (target.uid === u.uid || Math.hypot(target.x - nextX, target.y - nextY) <= effectiveRange) {
            u.x = nextX;
            u.y = nextY;
          }
        }
        u.isMoving = Math.hypot(u.vx, u.vy) > 16;

        if (u.attackTimer <= 0 && u.meleeElapsed === 0) {
          u.attackTimer = u.attackInterval;
          if (u.range <= 60 && u.troop.weapon !== 'heal') {
            // 启动三段式近战动作（前摇蓄力开始，真正扣血在爆发帧！）
            u.meleeElapsed = 0.0001;
            u.strikeHitApplied = false;
            u.meleeTargetUid = target.uid;
          } else {
            // 远程抛物线射击 / 治疗术（弓/杖轻微挥动反馈）
            u.meleeElapsed = 0.0001;
            u.strikeHitApplied = true;
            this.fireRangedAction(u, target, sq.aliveSoldiers);
          }
        }
      } else if (u.rootTimer <= 0) {
        let goalX: number;
        let goalY: number;
        if (target && target.alive) {
          goalX = target.x;
          goalY = target.y;
        } else {
          goalX = sq.anchorX + u.slotOffsetX;
          goalY = sq.anchorY + u.slotOffsetY;
        }

        const gdx = goalX - u.x;
        const gdy = goalY - u.y;
        const gDist = Math.hypot(gdx, gdy) || 1;

        let moveSpd = u.speed;
        if (u.troop.id === 'cavalry_xiliang' && this.elapsedSec <= 20) {
          moveSpd *= 1.5;
        }

        const seekWeight = gDist > 6 ? 1.0 : gDist / 6;
        // 冲向目标接战时降低友军排斥权重，避免二排士兵被友军推离而卡住不前
        const sepWeight = target && target.alive ? 0.55 : 1.0;
        let combX = (gdx / gDist) * seekWeight + sepX * sepWeight;
        let combY = (gdy / gDist) * seekWeight + sepY * sepWeight;
        const combLen = Math.hypot(combX, combY);
        if (combLen > 1.15) {
          combX = (combX / combLen) * 1.15;
          combY = (combY / combLen) * 1.15;
        }

        const smooth = Math.min(1, dt * 9.5);
        u.vx += (combX * moveSpd - u.vx) * smooth;
        u.vy += (combY * moveSpd - u.vy) * smooth;

        u.x = Math.max(85, Math.min(WORLD_W - 85, u.x + u.vx * dt));
        u.y = Math.max(100, Math.min(WORLD_H - 90, u.y + u.vy * dt));

        const speedMag = Math.hypot(u.vx, u.vy);
        u.isMoving = speedMag > 12;
        if (Math.abs(u.vx) > 3) {
          u.facingRight = u.vx >= 0;
        }

        // 骑兵移动时脚下定期生成淡出尘土粒子
        if (!this.headless && u.isMoving) {
          const isMounted = u.troop.category === 'cavalry' || u.troop.category === 'horsearcher' || Boolean(u.tpl.appearance.mounted);
          if (isMounted) {
            u.dustTimer -= dt;
            if (u.dustTimer <= 0) {
              u.dustTimer = 0.085 + this.visualRng.next() * 0.04;
              this.spawnCavalryDust(u.x - (u.facingRight ? 8 : -8), u.y);
            }
          }
        }
      } else {
        u.isMoving = false;
      }
    }

    // ==================== 阶段 5：抛物线投射物、地面插箭、刀光、粒子与弹跳飘字更新 ====================
    this.updateProjectiles(dt);

    if (this.headless) return;

    for (let i = this.groundArrows.length - 1; i >= 0; i--) {
      this.groundArrows[i].timer -= dt;
      if (this.groundArrows[i].timer <= 0) {
        swapRemove(this.groundArrows, i);
        if (this.groundArrowCursor >= this.groundArrows.length) {
          this.groundArrowCursor = 0;
        }
      }
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].timer -= dt;
      if (this.slashArcs[i].timer <= 0) swapRemove(this.slashArcs, i);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.timer -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'dust') pt.size += dt * 7;
      if (pt.timer <= 0) swapRemove(this.particles, i);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].timer -= dt;
      if (this.effects[i].timer <= 0) swapRemove(this.effects, i);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.timer -= dt;
      ft.vy += ft.gravity * dt;
      ft.x += ft.vx * dt;
      ft.y += ft.vy * dt;
      if (ft.timer <= 0) swapRemove(this.floatingTexts, i);
    }
    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      this.speechBubbles[i].timer -= dt;
      if (this.speechBubbles[i].timer <= 0) swapRemove(this.speechBubbles, i);
    }
    for (let i = this.breakStamps.length - 1; i >= 0; i--) {
      this.breakStamps[i].timer -= dt;
      if (this.breakStamps[i].timer <= 0) swapRemove(this.breakStamps, i);
    }
  }

  /** 近战阶段 2（爆发帧）：绘制程序化半月刀光弧线并结算重击/冲锋伤害 */
  private executeMeleeStrikeImpact(u: BattleUnit, aliveSoldiers: number) {
    const dir = u.facingRight ? 1 : -1;

    // 1. 生成程序化半月形挥砍刀光弧线
    if (!this.headless && this.slashArcs.length < 140) {
      this.slashArcs.push({
        x: u.x + dir * (u.isHero ? 16 : 10),
        y: u.y - (u.isHero ? 18 : 11),
        facingRight: u.facingRight,
        radius: u.isHero ? 26 : 16,
        color: u.isHero ? (u.side === 'player' ? '#fef08a' : '#fca5a5') : '#f1f5f9',
        isHero: u.isHero,
        timer: 0.11,
        maxTimer: 0.11,
      });
    }

    const strikeReach = u.range + (u.isHero ? 36 : 30);
    let target = u.meleeTargetUid ? this.unitMap.get(u.meleeTargetUid) || null : null;
    if (!target || !target.alive || Math.hypot(target.x - u.x, target.y - u.y) > strikeReach) {
      // 若原锁定目标刚死或被击退，顺劈 9 宫格内最近敌人
      const n = this.grid.queryNineCells(u.x, u.y, this.nineCellBuf);
      target = null;
      let bestD = strikeReach * strikeReach;
      for (let i = 0; i < n; i++) {
        const c = this.nineCellBuf[i];
        if (!c.alive || c.side === u.side) continue;
        const d2 = (c.x - u.x) * (c.x - u.x) + (c.y - u.y) * (c.y - u.y);
        if (d2 <= bestD) {
          bestD = d2;
          target = c;
        }
      }
    }

    if (!target) return;

    let atk = u.atk;
    if (u.atkBuffTimer > 0) atk *= 1 + u.atkBuffAmt;
    if (u.atkDebuffTimer > 0) atk *= 0.75;

    let critChance = u.crit + (u.isHero && u.troop.id === 'spear_daji' ? aliveSoldiers : 0);
    if (u.troop.id === 'spear_tuchen' && this.elapsedSec <= 30) critChance += 18;
    const isCrit = this.simRng.next() * 100 < critChance;
    let dmg = atk * (isCrit ? 1.65 : 1.0);

    const isCavalryFirstCharge = !u.firstStrikeDone && u.troop.category === 'cavalry';
    if (!u.firstStrikeDone && u.troop.id === 'infantry_xianzhen') {
      dmg += u.maxHp * 0.12;
    }
    if (!u.firstStrikeDone && u.troop.id === 'cavalry_hubao') {
      target.stunTimer = Math.max(target.stunTimer, 1.4);
    }
    if (isCavalryFirstCharge) {
      dmg *= 1.35;
      // 骑兵重击冲锋触发镜头微震与 40ms 顿帧！
      if (u.isHero || u.troop.tier >= 2) {
        this.triggerImpactFeedback(u.isHero ? 7.5 : 4.5, 0.18, u.isHero);
      }
    }
    if (
      u.cavChargeDmg > 0 &&
      (u.troop.category === 'cavalry' || u.troop.category === 'horsearcher')
    ) {
      dmg *= 1 + (u.cavChargeDmg / 100) * (!u.firstStrikeDone ? 1.0 : 0.45);
    }
    u.firstStrikeDone = true;

    this.events.emit('unit:attack', {
      attackerUid: u.uid,
      targetUid: target.uid,
      kind: 'melee',
      side: u.side,
      x: u.x,
      y: u.y,
    });
    const ignoreDef = u.troop.id === 'spear_tuchen' && this.elapsedSec <= 30;
    const kbForce = isCavalryFirstCharge ? 280 : isCrit ? 185 : u.isHero ? 145 : 95;
    this.applyDamage(u, target, dmg, false, isCrit, u.troop.weapon, ignoreDef, kbForce);

    this.advanceHeroAttackCounter(u, aliveSoldiers);
  }

  /** 远程抛物线射击（高抛弧线 + 散射落空插地判定）与治疗术 */
  private fireRangedAction(u: BattleUnit, target: BattleUnit, aliveSoldiers: number) {
    let atk = u.atk;
    if (u.atkBuffTimer > 0) atk *= 1 + u.atkBuffAmt;
    if (u.atkDebuffTimer > 0) atk *= 0.75;
    if (u.troop.id === 'archer_wudang') {
      atk *= 1 + Math.min(0.4, u.kills * 0.04);
    }

    const sx = u.x + (u.facingRight ? 8 : -8);
    const sy = u.y - 18;

    if (u.troop.weapon === 'heal' && target.side === u.side) {
      const healAmt = atk * (u.troop.id === 'healer_yuyi' ? 1.15 : 1.0);
      this.projectiles.push({
        x: sx,
        y: sy,
        sx,
        sy,
        tx: target.x,
        ty: target.y - 14,
        arcHeight: 24,
        angle: 0,
        targetUid: target.uid,
        sourceUid: u.uid,
        progress: 0,
        duration: 0.3,
        kind: 'heal',
        damage: healAmt,
        isCrit: false,
        willMissGround: false,
        side: u.side,
        weapon: 'heal',
        troopId: u.troop.id,
      });
      this.events.emit('unit:attack', {
        attackerUid: u.uid,
        targetUid: target.uid,
        kind: 'heal',
        side: u.side,
        x: u.x,
        y: u.y,
      });
    } else {
      const critChance = u.crit + (u.isHero && u.troop.id === 'spear_daji' ? aliveSoldiers : 0);
      const isCrit = this.simRng.next() * 100 < critChance;
      let dmg = atk * (isCrit ? 1.65 : 1.0);
      if (u.archerDmgPct > 0 && (u.troop.category === 'archer' || u.troop.category === 'mage')) {
        dmg *= 1 + u.archerDmgPct / 100;
      }
      if (
        u.troop.id === 'mage_moulue' &&
        (target.stunTimer > 0 || target.rootTimer > 0 || target.antiHealTimer > 0 || target.atkDebuffTimer > 0)
      ) {
        dmg *= 1.2;
      }

      const isArrow = u.troop.weapon !== 'magic' && u.troop.weapon !== 'heal';
      const attackKind: 'arrow' | 'magic' = isArrow ? 'arrow' : 'magic';
      this.events.emit('unit:attack', {
        attackerUid: u.uid,
        targetUid: target.uid,
        kind: attackKind,
        side: u.side,
        x: u.x,
        y: u.y,
      });
      // 约 18% 散射箭矢落在敌人脚边地面插地保留 2 秒，营造震撼古战场箭雨插地效果！
      const willMissGround = isArrow && !u.isHero && this.simRng.next() < 0.18;
      const scatterX = willMissGround ? (this.simRng.next() - 0.5) * 34 : (this.simRng.next() - 0.5) * 8;
      const scatterY = willMissGround ? (this.simRng.next() - 0.5) * 24 : 0;
      const tx = target.x + scatterX;
      const ty = (willMissGround ? target.y + 2 : target.y - 12) + scatterY;
      const dist = Math.hypot(tx - sx, ty - sy);
      const arcHeight = isArrow ? Math.max(46, dist * 0.3) : Math.max(22, dist * 0.14);

      this.projectiles.push({
        x: sx,
        y: sy,
        sx,
        sy,
        tx,
        ty,
        arcHeight,
        angle: Math.atan2(ty - sy - 4 * arcHeight, tx - sx),
        targetUid: target.uid,
        sourceUid: u.uid,
        progress: 0,
        duration: Math.max(0.24, Math.min(0.58, dist / 460)),
        kind: attackKind,
        damage: dmg,
        isCrit,
        willMissGround,
        side: u.side,
        weapon: isArrow ? u.troop.weapon : 'magic',
        troopId: u.troop.id,
      });
    }

    this.advanceHeroAttackCounter(u, aliveSoldiers);
  }

  private advanceHeroAttackCounter(u: BattleUnit, aliveSoldiers: number) {
    if (!u.isHero) return;
    u.attackCount++;
    const sk = u.tpl.activeSkill;
    if (sk.triggerType === 'attacks') {
      const cdScale = Math.max(0.4, 1 - u.skillCooldownPct / 100);
      const neededAttacks = Math.max(2, Math.round(sk.triggerValue * cdScale));
      if (u.attackCount >= neededAttacks) {
        u.attackCount = 0;
        this.triggerHeroSkill(u, aliveSoldiers);
      }
    }
  }

  private updateSquadMacroTargets(dt: number) {
    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.aliveCount === 0) continue;
      const curTgt = sq.targetSquadId ? this.squadMap.get(sq.targetSquadId) : null;
      if (curTgt && curTgt.aliveCount > 0 && curTgt.side !== sq.side) {
        curTgt.engagedByCount++;
      }
    }

    for (let i = 0; i < this.squads.length; i++) {
      const sq = this.squads[i];
      if (sq.aliveCount === 0) continue;

      sq.retargetTimer -= dt;
      let targetSq = sq.targetSquadId ? this.squadMap.get(sq.targetSquadId) || null : null;
      if (!targetSq || targetSq.aliveCount === 0 || sq.retargetTimer <= 0) {
        targetSq = this.pickMacroTargetSquad(sq);
        sq.targetSquadId = targetSq ? targetSq.id : null;
        sq.retargetTimer = 0.4 + this.simRng.next() * 0.2;
      }

      if (!targetSq) continue;

      const dx = targetSq.cx - sq.anchorX;
      const dy = targetSq.cy - sq.anchorY;
      const dist = Math.hypot(dx, dy) || 1;
      // 远程方阵预留 52px 阵型纵深，确保后排士兵也能进入射程而不是停在射程外发呆
      const stopDist = sq.troop.range > 60 ? Math.max(40, sq.troop.range - 52) : 18;

      if (dist > stopDist) {
        let spd = sq.troop.speed;
        if (
          sq.cavMoveSpeedPct > 0 &&
          (sq.troop.category === 'cavalry' || sq.troop.category === 'horsearcher')
        ) {
          spd *= 1 + sq.cavMoveSpeedPct / 100;
        }
        if (sq.troop.id === 'cavalry_xiliang' && this.elapsedSec <= 20) spd *= 1.45;
        const stepLen = Math.min(dist - stopDist, spd * dt);
        sq.anchorX += (dx / dist) * stepLen;
        sq.anchorY += (dy / dist) * stepLen;

        const leadX = sq.anchorX - sq.cx;
        const leadY = sq.anchorY - sq.cy;
        const leadDist = Math.hypot(leadX, leadY);
        if (leadDist > 60) {
          sq.anchorX = sq.cx + (leadX / leadDist) * 60;
          sq.anchorY = sq.cy + (leadY / leadDist) * 60;
        }
      }
    }
  }

  private pickMacroTargetSquad(sq: BattleSquad): BattleSquad | null {
    const wantAlly = sq.troop.ai === 'heal_lowest';
    let best: BattleSquad | null = null;
    let bestScore = Infinity;

    for (let j = 0; j < this.squads.length; j++) {
      const cand = this.squads[j];
      if (cand.aliveCount === 0 || cand.id === sq.id) continue;

      if (wantAlly) {
        if (cand.side !== sq.side) continue;
        // 优先跟随真正受伤的友军方阵，其次跟随前排近战方阵，避免医官停留在满血后排旁发呆
        let totalHp = 0;
        let totalMaxHp = 0;
        let hasInjured = false;
        for (let k = 0; k < cand.units.length; k++) {
          const cu = cand.units[k];
          if (!cu.alive) continue;
          totalHp += cu.hp;
          totalMaxHp += cu.maxHp;
          if (cu.hp < cu.maxHp) hasInjured = true;
        }
        const missingRatio = totalMaxHp > 0 ? 1 - totalHp / totalMaxHp : 0;
        const d = Math.hypot(cand.cx - sq.cx, cand.cy - sq.cy);
        const score =
          d +
          (cand.troop.range < 60 ? -180 : 0) -
          (hasInjured ? 260 + missingRatio * 400 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      } else {
        if (cand.side === sq.side) continue;
        const d = Math.hypot(cand.cx - sq.cx, cand.cy - sq.cy);
        let score = d;

        if (sq.troop.ai === 'flank_backline') {
          if (cand.troop.armor === 'cloth') score -= 260;
        } else if (sq.troop.ai === 'frontline_hold') {
          score += Math.abs(cand.row - sq.row) * 145;
        } else {
          score += Math.abs(cand.row - sq.row) * 45;
        }

        const cap = cand.troop.id === 'shield_tengjia' && cand.isSoloLane ? 3 : cand.troop.maxEngage;
        if (cand.engagedByCount >= cap) {
          score += 110;
        }

        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }
    // 若医官方阵是己方最后存活部队（找不到其他友军方阵），改为锁定最近敌方方阵避免僵死
    if (!best && wantAlly) {
      for (let j = 0; j < this.squads.length; j++) {
        const cand = this.squads[j];
        if (cand.aliveCount === 0 || cand.side === sq.side) continue;
        const d = Math.hypot(cand.cx - sq.cx, cand.cy - sq.cy);
        if (d < bestScore) {
          bestScore = d;
          best = cand;
        }
      }
    }
    return best;
  }

  private queryRangedTargetInGrid(u: BattleUnit, wantAlly: boolean): BattleUnit | null {
    const n = this.grid.queryRadius(u.x, u.y, u.range, this.radiusBuf);
    let best: BattleUnit | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < n; i++) {
      const cand = this.radiusBuf[i];
      if (!cand.alive || cand.uid === u.uid) continue;
      if (wantAlly) {
        if (cand.side !== u.side || cand.hp >= cand.maxHp) continue;
        const score = (cand.hp / cand.maxHp) * 300 - (cand.isHero ? 40 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      } else {
        if (cand.side === u.side) continue;
        const d2 = (cand.x - u.x) * (cand.x - u.x) + (cand.y - u.y) * (cand.y - u.y);
        if (d2 < bestScore) {
          bestScore = d2;
          best = cand;
        }
      }
    }
    return best;
  }

  private placeGroundArrow(x: number, y: number, angle: number) {
    if (this.headless) return;
    if (this.groundArrows.length < MAX_GROUND_ARROWS) {
      this.groundArrows.push({
        x,
        y,
        angle,
        timer: 2.0, // 地面插箭保留 2.0 秒后淡出！
        maxTimer: 2.0,
      });
    } else {
      const idx = this.groundArrowCursor % MAX_GROUND_ARROWS;
      const slot = this.groundArrows[idx];
      slot.x = x;
      slot.y = y;
      slot.angle = angle;
      slot.timer = 2.0;
      slot.maxTimer = 2.0;
      this.groundArrowCursor = (idx + 1) % MAX_GROUND_ARROWS;
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt / p.duration;
      const tgt = this.unitMap.get(p.targetUid);
      if (!p.willMissGround && tgt && tgt.alive) {
        p.tx = tgt.x;
        p.ty = tgt.y - 12;
      }

      const pr = Math.min(1, p.progress);
      // 真实高抛抛物线轨迹：y(p) = sy + (ty - sy)*p - 4*H*p*(1 - p)
      p.x = p.sx + (p.tx - p.sx) * pr;
      p.y = p.sy + (p.ty - p.sy) * pr - 4 * p.arcHeight * pr * (1 - pr);
      // 箭头精确沿抛物线一阶导数（瞬时速度切线）实时旋转！
      const vx = p.tx - p.sx;
      const vy = p.ty - p.sy - 4 * p.arcHeight * (1 - 2 * pr);
      p.angle = Math.atan2(vy, vx);

      if (p.progress >= 1) {
        const src = this.unitMap.get(p.sourceUid) || null;
        let landedHit = false;
        if (p.kind === 'heal') {
          if (tgt && tgt.alive) {
            landedHit = true;
            this.applyHeal(src, tgt, p.damage);
            if (p.troopId === 'healer_xianshu') {
              tgt.atkBuffTimer = 10;
              tgt.atkBuffAmt = Math.max(tgt.atkBuffAmt, 0.12);
            } else if (p.troopId === 'healer_fangshu') {
              tgt.skillDmgRedTimer = 5;
            }
          }
        } else if (p.willMissGround || !tgt || !tgt.alive) {
          // 未命中或目标已阵亡：箭矢插在地面保留 2 秒淡出！
          if (p.kind === 'arrow' || p.kind === 'snipe') {
            this.placeGroundArrow(p.tx, p.ty + 6, p.angle);
          }
        } else if (tgt.rangedImmuneTimer > 0 && p.kind !== 'snipe') {
          if (p.kind === 'arrow') this.placeGroundArrow(tgt.x + (this.visualRng.next() - 0.5) * 14, tgt.y + 4, p.angle);
          this.pushFloatingText({
            x: tgt.x,
            y: tgt.y - 26,
            text: '免疫',
            color: '#7cd9ff',
            size: 12,
          });
        } else {
          const hit = this.applyDamage(src, tgt, p.damage, p.kind === 'snipe', p.isCrit, p.weapon, false, p.kind === 'snipe' ? 240 : 65);
          landedHit = hit;
          // 若被目标闪避，箭矢同样钉入其身后地面保留 2 秒！
          if (!hit && (p.kind === 'arrow' || p.kind === 'snipe')) {
            this.placeGroundArrow(p.tx, tgt.y + 4, p.angle);
          }
          if (hit && p.troopId === 'mage_junshi') {
            tgt.antiHealTimer = 5;
          }
          if (
            hit &&
            (p.kind === 'arrow' || p.kind === 'snipe') &&
            src &&
            src.alive &&
            tgt.arrowReflectChance > 0 &&
            this.simRng.next() * 100 < tgt.arrowReflectChance
          ) {
            const refDmg = Math.max(8, Math.round(p.damage * 0.35));
            src.hp -= refDmg;
            src.hitFlashTimer = 0.06;
            this.spawnHitSparks(tgt.x, tgt.y - (tgt.isHero ? 20 : 12), 5, '#c084fc');
            this.pushFloatingText({
              x: tgt.x,
              y: tgt.y - (tgt.isHero ? 38 : 22),
              text: `反伤 ${refDmg}`,
              color: '#d8b4fe',
              size: 13,
            });
            if (this.heroStats[tgt.squadId]) {
              this.heroStats[tgt.squadId].damage += refDmg;
            }
            if (src.hp <= 0) this.handleUnitDeath(tgt, src);
          }
        }
        this.events.emit('projectile:land', {
          kind: p.kind,
          hit: landedHit,
          x: p.tx,
          y: p.ty,
        });
        swapRemove(this.projectiles, i);
      }
    }
  }

  private triggerHeroSkill(hero: BattleUnit, _aliveSoldiers: number) {
    const sk = hero.tpl.activeSkill;
    this.events.emit('hero:skill', {
      heroUid: hero.uid,
      heroId: hero.heroId,
      skillName: sk.name,
      side: hero.side,
      x: hero.x,
      y: hero.y,
    });

    // 武将释放大招触发轻微镜头震动（带衰减）与 40ms 顿帧（Hitstop）！
    this.triggerImpactFeedback(8.5, 0.24, true);

    // 触发武将大招挥动骨骼动作（冷却型技能如妖术/咆哮/治疗同样有明显抬手挥动表现）
    if (hero.meleeElapsed === 0) {
      hero.meleeElapsed = 0.0001;
      hero.strikeHitApplied = true;
    }

    const skillLvMult = 1 + ((hero.skillLevel || 1) - 1) * HERO_SKILL_UPGRADE_CONFIG.bonusPerLevel;
    const yaoshuMult = hero.troop.id === 'mage_yaoshu' ? 1 + Math.min(0.3, hero.kills * 0.03) : 1;
    const power = sk.basePower * (0.85 + hero.atk / 650) * yaoshuMult * skillLvMult;

    this.pushFloatingText({
      x: hero.x,
      y: hero.y - 58,
      text: `${hero.tpl.name} · ${sk.name}`,
      color: hero.side === 'player' ? '#fef08a' : '#fca5a5',
      size: 18,
      isBanner: true,
      duration: 1.75,
    });
    if (!this.headless && this.speechBubbles.length < 4 && hero.tpl.battleCry) {
      this.speechBubbles.push({
        unitUid: hero.uid,
        text: hero.tpl.battleCry,
        timer: 1.65,
        maxTimer: 1.65,
      });
    }

    if (sk.effectType === 'aoe_heal') {
      const n = this.grid.queryRadius(hero.x, hero.y, sk.radius * 1.4, this.radiusBuf);
      let healed = 0;
      for (let i = 0; i < n && healed < sk.maxTargets; i++) {
        const a = this.radiusBuf[i];
        if (a.alive && a.side === hero.side && a.hp < a.maxHp) {
          this.applyHeal(hero, a, power);
          healed++;
        }
      }
      if (!this.headless) {
        this.effects.push({ x: hero.x, y: hero.y, radius: sk.radius, color: '#2ecc71', kind: 'heal', timer: 0.9, maxTimer: 0.9 });
      }
      return;
    }

    if (sk.effectType === 'team_buff_atk' || sk.effectType === 'team_buff_spd') {
      const n = this.grid.queryRadius(hero.x, hero.y, sk.radius * 1.5, this.radiusBuf);
      let cnt = 0;
      for (let i = 0; i < n && cnt < 25; i++) {
        const a = this.radiusBuf[i];
        if (!a.alive || a.side !== hero.side) continue;
        cnt++;
        if (sk.effectType === 'team_buff_atk') {
          a.atkBuffTimer = 7;
          a.atkBuffAmt = Math.max(a.atkBuffAmt, 0.28);
        } else {
          a.spdBuffTimer = 7;
          a.spdBuffAmt = Math.max(a.spdBuffAmt, 0.32);
        }
      }
      if (!this.headless) {
        this.effects.push({ x: hero.x, y: hero.y, radius: sk.radius, color: '#f1c40f', kind: 'buff', timer: 1.0, maxTimer: 1.0 });
      }
      return;
    }

    if (sk.effectType === 'reflect_shield') {
      hero.reflectTimer = 6;
      hero.reflectRatio = 0.45;
      this.applyHeal(hero, hero, hero.maxHp * 0.14);
      if (!this.headless) {
        this.effects.push({ x: hero.x, y: hero.y, radius: 55, color: '#a855f7', kind: 'reflect', timer: 1.0, maxTimer: 1.0 });
      }
      return;
    }

    if (sk.effectType === 'snipe_ranged' || sk.effectType === 'snipe_hero') {
      let bestHero: BattleUnit | null = null;
      let bestD = Infinity;
      for (let s = 0; s < this.squads.length; s++) {
        const sq = this.squads[s];
        if (sq.side === hero.side || !sq.heroUnit.alive) continue;
        if (sk.effectType === 'snipe_ranged' && sq.heroUnit.range <= 60) continue;
        const d = Math.hypot(sq.heroUnit.x - hero.x, sq.heroUnit.y - hero.y);
        if (d < bestD) {
          bestD = d;
          bestHero = sq.heroUnit;
        }
      }
      if (bestHero) {
        if (!this.headless) {
          this.effects.push({
            x: hero.x,
            y: hero.y,
            radius: 48,
            color: hero.side === 'player' ? '#38bdf8' : '#f87171',
            kind: 'ring',
            timer: 0.55,
            maxTimer: 0.55,
          });
        }
        const dist = Math.hypot(bestHero.x - hero.x, bestHero.y - hero.y);
        const arcH = Math.max(36, dist * 0.2);
        this.projectiles.push({
          x: hero.x,
          y: hero.y - 24,
          sx: hero.x,
          sy: hero.y - 24,
          tx: bestHero.x,
          ty: bestHero.y - 16,
          arcHeight: arcH,
          angle: 0,
          targetUid: bestHero.uid,
          sourceUid: hero.uid,
          progress: 0,
          duration: 0.25,
          kind: 'snipe',
          damage: power * 1.45,
          isCrit: true,
          willMissGround: false,
          side: hero.side,
          weapon: hero.troop.weapon,
          troopId: hero.troop.id,
        });
      }
      return;
    }

    const curTarget = hero.targetUid ? this.unitMap.get(hero.targetUid) : null;
    const cx = hero.range > 60 && curTarget && curTarget.alive ? curTarget.x : hero.x;
    const cy = hero.range > 60 && curTarget && curTarget.alive ? curTarget.y : hero.y;

    const n = this.grid.queryRadius(cx, cy, sk.radius * 1.15, this.radiusBuf);
    const totalDmg = power * Math.max(1, sk.hits * 0.65);
    let hit = 0;

    for (let i = 0; i < n && hit < sk.maxTargets; i++) {
      const e = this.radiusBuf[i];
      if (!e.alive || e.side === hero.side) continue;
      hit++;
      const kb = sk.effectType === 'aoe_knockback' ? 320 : 140;
      this.applyDamage(hero, e, totalDmg, true, false, hero.troop.weapon, false, kb);
      if (sk.effectType === 'aoe_knockback') {
        e.stunTimer = Math.max(e.stunTimer, 0.7);
      } else if (sk.effectType === 'aoe_stun') {
        e.stunTimer = Math.max(e.stunTimer, sk.duration || 2.8);
      } else if (sk.effectType === 'aoe_polymorph') {
        e.polymorphTimer = Math.max(e.polymorphTimer, sk.duration || 3.5);
      }
    }

    if (sk.effectType === 'lifesteal_slash') {
      this.applyHeal(hero, hero, Math.min(hero.maxHp * 0.22, totalDmg * 0.55));
    }

    if (!this.headless) {
      const fxKind: VisualEffect['kind'] =
        hero.tpl.category === 'mage' ? 'lightning' : hero.tpl.category === 'archer' ? 'arrows' : 'slash';
      const fxColor =
        hero.tpl.category === 'mage' ? '#7c9eff' : hero.tpl.category === 'archer' ? '#f59e0b' : '#ef4444';
      this.effects.push({ x: cx, y: cy, radius: sk.radius, color: fxColor, kind: fxKind, timer: 0.75, maxTimer: 0.75 });
    }
  }

  /**
   * 统一伤害结算与【命中反馈三件套】：
   * 1) 60ms 受击纯白闪亮 (hitFlashTimer = 0.06)
   * 2) 瞬时击退初速度 (kbVx, kbVy)，每帧乘以 0.85 阻尼刹停
   * 3) 4~8 颗受击火花粒子 + 抛物线弹跳伤害飘字（暴击放大）
   */
  private applyDamage(
    src: BattleUnit | null,
    tgt: BattleUnit,
    rawAmount: number,
    isSkill: boolean,
    isCrit: boolean,
    weapon: TroopDef['weapon'],
    ignoreDef = false,
    knockbackSpeed = 100
  ): boolean {
    if (!tgt.alive) return false;

    if (!isSkill && this.simRng.next() * 100 < tgt.dodge * 0.6) {
      if (tgt.isHero) {
        this.pushFloatingText({ x: tgt.x, y: tgt.y - 34, text: '闪避', color: '#e2e8f0', size: 12 });
      }
      return false;
    }

    let mult = getCounterMultiplier(weapon, tgt.troop.armor);
    if (!ignoreDef) {
      mult *= 100 / (100 + tgt.def * 1.45);
    }

    if (tgt.troop.id === 'shield_big' && weapon !== 'magic') mult *= 0.85;
    if (tgt.troop.id === 'shield_tengjia' && tgt.isSoloLane && weapon !== 'magic') mult *= 0.8;
    if (tgt.troop.id === 'cavalry_xiliang' && this.elapsedSec <= 20) mult *= 0.7;
    if (isSkill && tgt.skillDmgRedTimer > 0) mult *= 0.7;

    const finalDmg = Math.max(12, Math.round(rawAmount * mult));
    tgt.hp -= finalDmg;

    // 1) 受击闪白 60ms
    tgt.hitFlashTimer = 0.06;

    // 2) 瞬时击退速度（重甲盾兵抗击退系数更高）
    if (knockbackSpeed > 0) {
      const resist = tgt.troop.category === 'shield' ? 0.45 : tgt.isHero ? 0.65 : 1.0;
      const kdx = src ? tgt.x - src.x : tgt.side === 'enemy' ? -1 : 1;
      const kdy = src ? (tgt.y - src.y) * 0.35 : 0;
      const kLen = Math.hypot(kdx, kdy) || 1;
      tgt.kbVx = (kdx / kLen) * knockbackSpeed * resist;
      tgt.kbVy = (kdy / kLen) * knockbackSpeed * resist;
    }

    // 3) 命中点爆出 4~8 个火花粒子
    if (!this.headless) {
      const sparkCount = isCrit || isSkill ? 8 : tgt.isHero ? 6 : 4;
      const sparkColor = weapon === 'magic' ? '#60a5fa' : isCrit ? '#fbbf24' : '#fb923c';
      this.spawnHitSparks(tgt.x, tgt.y - (tgt.isHero ? 20 : 11), sparkCount, sparkColor);
    }

    if (isSkill && src && src.alive && tgt.reflectTimer > 0) {
      const refDmg = Math.round(finalDmg * tgt.reflectRatio);
      src.hp -= refDmg;
      src.hitFlashTimer = 0.06;
      if (src.hp <= 0) this.handleUnitDeath(tgt, src);
    }

    if (src && this.heroStats[src.squadId]) {
      this.heroStats[src.squadId].damage += finalDmg;
    }

    // 兵符吸血词条：按造成伤害比例回复攻击者生命
    if (src && src.alive && src.lifestealPct > 0 && finalDmg > 0) {
      const leechAmt = Math.round(finalDmg * (src.lifestealPct / 100));
      if (leechAmt > 0) {
        this.applyHeal(src, src, leechAmt);
      }
    }

    // 抛物线弹跳伤害飘字，暴击字号明显放大（20px vs 13px）！
    if (!this.headless && (tgt.isHero || isCrit || isSkill)) {
      this.pushFloatingText({
        x: tgt.x + (this.visualRng.next() - 0.5) * 10,
        y: tgt.y - (tgt.isHero ? 42 : 22),
        text: isCrit ? `暴 ${finalDmg}` : `${finalDmg}`,
        color: isCrit ? '#fde047' : isSkill ? '#f472b6' : '#ffffff',
        size: isCrit ? 21 : isSkill ? 16 : 13,
        isCrit,
      });
    }

    this.events.emit('unit:damage', {
      attackerUid: src ? src.uid : null,
      targetUid: tgt.uid,
      amount: finalDmg,
      isCrit,
      isSkill,
      x: tgt.x,
      y: tgt.y,
    });

    if (tgt.hp <= 0) {
      this.handleUnitDeath(src, tgt);
    }
    return true;
  }

  private applyHeal(src: BattleUnit | null, tgt: BattleUnit, rawAmount: number) {
    if (!tgt.alive) return;
    let amt = rawAmount;
    if (tgt.antiHealTimer > 0) amt *= 0.5;
    const actual = Math.min(tgt.maxHp - tgt.hp, Math.round(amt));
    if (actual <= 0) return;
    tgt.hp += actual;
    if (src && this.heroStats[src.squadId]) {
      this.heroStats[src.squadId].heal += actual;
    }
    this.events.emit('unit:heal', {
      healerUid: src ? src.uid : null,
      targetUid: tgt.uid,
      amount: actual,
      x: tgt.x,
      y: tgt.y,
    });
    if (!this.headless && tgt.isHero) {
      this.pushFloatingText({
        x: tgt.x,
        y: tgt.y - 36,
        text: `+${actual}`,
        color: '#4ade80',
        size: 14,
      });
    }
  }

  private handleUnitDeath(killer: BattleUnit | null, victim: BattleUnit) {
    if (!victim.alive) return;
    victim.alive = false;
    victim.hp = 0;

    this.events.emit('unit:death', {
      killerUid: killer ? killer.uid : null,
      victimUid: victim.uid,
      isHero: victim.isHero,
      side: victim.side,
      x: victim.x,
      y: victim.y,
    });

    if (victim.isHero && this.heroStats[victim.squadId]) {
      this.heroStats[victim.squadId].alive = false;
      this.triggerImpactFeedback(6.5, 0.2, false);
      this.pushFloatingText({
        x: victim.x,
        y: victim.y - 44,
        text: `${victim.tpl.name} 阵亡！`,
        color: '#ef4444',
        size: 16,
        isBanner: true,
      });
    }

    if (killer && killer.alive && victim.troop.id === 'infantry_huwei') {
      killer.atkDebuffTimer = 15;
    }

    if (killer) {
      killer.kills++;
      if (this.heroStats[killer.squadId]) {
        this.heroStats[killer.squadId].kills++;
      }
      if (killer.side === 'player') {
        this.baguaPoints = Math.min(this.maxBaguaPoints, this.baguaPoints + (victim.isHero ? 3 : 0.12));
      }
    }
  }

  private finishBattle(playerAlive: number, enemyAlive: number) {
    this.finished = true;
    const victory =
      enemyAlive === 0 ||
      (playerAlive > 0 && playerAlive / Math.max(1, this.playerTotal) >= enemyAlive / Math.max(1, this.enemyTotal));
    this.events.emit('battle:finish', {
      victory,
      durationSec: Math.round(this.elapsedSec),
      playerAlive,
      enemyAlive,
    });

    let mvpHeroId = '';
    let bestScore = -1;
    for (const st of Object.values(this.heroStats)) {
      if (st.side !== 'player') continue;
      const sc = st.damage + st.heal * 1.2 + st.kills * 300;
      if (sc > bestScore) {
        bestScore = sc;
        mvpHeroId = st.heroId;
      }
    }

    const starsEarned: 0 | 1 | 2 | 3 = !victory
      ? 0
      : this.elapsedSec <= 120
      ? 3
      : this.elapsedSec <= 150
      ? 2
      : 1;

    this.result = {
      victory,
      cityId: this.cityId,
      durationSec: Math.round(this.elapsedSec),
      starsEarned,
      playerRemaining: playerAlive,
      playerTotal: this.playerTotal,
      enemyRemaining: enemyAlive,
      enemyTotal: this.enemyTotal,
      mvpHeroId,
      heroStats: this.heroStats,
      rewards: victory
        ? this.rewards
        : {
            gold: Math.round(this.rewards.gold * 0.2),
            wood: Math.round(this.rewards.wood * 0.2),
            stone: Math.round(this.rewards.stone * 0.2),
            iron: Math.round(this.rewards.iron * 0.2),
            exp: Math.round(this.rewards.exp * 0.3),
          },
    };
  }

  public getHudSnapshot(): BattleHudSnapshot {
    let playerAlive = 0;
    let enemyAlive = 0;
    let playerSquadsAlive = 0;
    let enemySquadsAlive = 0;

    for (let s = 0; s < this.squads.length; s++) {
      const sq = this.squads[s];
      const aliveInSq = sq.aliveCount;
      if (sq.side === 'player') {
        playerAlive += aliveInSq;
        if (aliveInSq > 0) playerSquadsAlive++;
      } else {
        enemyAlive += aliveInSq;
        if (aliveInSq > 0) enemySquadsAlive++;
      }
    }

    return {
      elapsedSec: this.elapsedSec,
      timeLimitSec: this.timeLimitSec,
      playerOnLeft: this.playerOnLeft,
      playerAlive,
      playerTotal: this.playerTotal,
      enemyAlive,
      enemyTotal: this.enemyTotal,
      playerSquadsAlive,
      enemySquadsAlive,
      baguaPoints: Math.floor(this.baguaPoints),
      maxBaguaPoints: this.maxBaguaPoints,
      stratagemCooldowns: { ...this.stratagemCooldowns },
      feedMessages: [...this.feedMessages],
      finished: this.finished,
      result: this.result,
    };
  }

  public screenToWorld(sx: number, sy: number, viewW: number, viewH: number) {
    return this.camera.screenToWorld(sx, sy, viewW, viewH);
  }

  public getRenderState(): BattleRenderState {
    return {
      worldW: WORLD_W,
      worldH: WORLD_H,
      playerOnLeft: this.playerOnLeft,
      elapsedSec: this.elapsedSec,
      animClock: this.animClock,
      finished: this.finished,
      camera: this.camera,
      units: this.units,
      unitMap: this.unitMap,
      projectiles: this.projectiles,
      groundArrows: this.groundArrows,
      slashArcs: this.slashArcs,
      particles: this.particles,
      effects: this.effects,
      floatingTexts: this.floatingTexts,
      speechBubbles: this.speechBubbles,
      breakStamps: this.breakStamps,
      selectedStratagemId: this.selectedStratagemId,
      hoverWorldX: this.hoverWorldX,
      hoverWorldY: this.hoverWorldY,
    };
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    if (!this.renderer) return;
    this.renderer.render(this.getRenderState(), ctx, viewW, viewH);
  }
}
