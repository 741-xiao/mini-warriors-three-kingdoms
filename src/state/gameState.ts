import {
  BaseTroopCategory,
  EquipmentItem,
  FormationSlot,
  OwnedHero,
  PlayerState,
  TalismanAffix,
  TalismanItem,
} from '../types/game';
import { HERO_LIST, HERO_TEMPLATES } from '../data/heroes';
import { TROOPS } from '../data/troops';
import { getMaxDeploySlots } from '../data/buildings';
import {
  GACHA_PITY_CONFIG,
  HERO_SKILL_UPGRADE_CONFIG,
  SQUAD_EXPANSION_TIERS,
} from '../config/upgradeCost';
import {
  LOOT_DROP_TABLES,
  LootSourceType,
  TALISMAN_AFFIX_POOL,
  TALISMAN_NAME_PREFIXES,
  TALISMAN_RARITY_META,
  TALISMAN_RARITY_ORDER,
  TalismanAffixKey,
  TalismanRarity,
} from '../config/lootTable';
import { HERO_BONDS } from '../config/bonds';
import { SaveManager } from '../core/SaveManager';
import {
  CANONICAL_EQUIPMENTS,
  computeHeroEquipSetBonuses,
  DEFAULT_EQUIPMENT_APPEARANCE,
} from '../config/equipment';

export const gameSaveManager = new SaveManager<PlayerState>();

export const STARTER_EQUIP_POOL: EquipmentItem[] = CANONICAL_EQUIPMENTS.map((e) => ({ ...e, appearance: e.appearance || DEFAULT_EQUIPMENT_APPEARANCE[e.quality] }));

export function createInitialPlayerState(): PlayerState {
  const starterIds = [
    'caiyan',
    'caoren',
    'zhaoyun',
    'zhugeliang',
    'huangzhong',
    'lvbu',
    'zhouyu',
    'liubei',
    'weiyan',
    'guosi',
    'jinxuan',
    'buzhi',
    'leibo',
  ];

  const heroes: Record<string, OwnedHero> = {};
  starterIds.forEach((id) => {
    const tpl = HERO_TEMPLATES[id];
    if (!tpl) return;
    const isStarterCore = ['caiyan', 'caoren', 'zhaoyun', 'zhugeliang', 'lvbu', 'weiyan'].includes(id);
    heroes[id] = {
      templateId: id,
      level: isStarterCore ? 8 : 5,
      exp: 120,
      stars: tpl.quality === 'purple' ? (id === 'zhugeliang' ? 4 : 2) : 1,
      skillLevel: isStarterCore ? 3 : 1,
      awakened: false,
      troopId: tpl.defaultTroopId,
      troopLevel: 3,
      petIds: id === 'zhugeliang' ? ['jade_turtle', 'azure_crane'] : [],
      equipment: isStarterCore
        ? {
            weapon: { ...STARTER_EQUIP_POOL[1] },
            helmet: { ...STARTER_EQUIP_POOL[5] },
            armor: { ...STARTER_EQUIP_POOL[9] },
            boots: { ...STARTER_EQUIP_POOL[13] },
          }
        : {},
    };
  });

  // 默认 9 将阵型（col 0 最靠前排中线，col 3 居后排）
  const formation: FormationSlot[] = [
    { heroId: 'caoren', row: 2, col: 0 },
    { heroId: 'weiyan', row: 1, col: 0 },
    { heroId: 'zhaoyun', row: 3, col: 0 },
    { heroId: 'buzhi', row: 0, col: 1 },
    { heroId: 'lvbu', row: 4, col: 1 },
    { heroId: 'zhugeliang', row: 2, col: 2 },
    { heroId: 'zhouyu', row: 1, col: 2 },
    { heroId: 'huangzhong', row: 3, col: 2 },
    { heroId: 'caiyan', row: 2, col: 3 },
  ];

  return {
    dailyDate: localDay(Date.now()),
    salaryClaimed: false,
    staminaUpdatedAt: Date.now(),
    lordName: '汉室主公',
    lordLevel: 10,
    lordExp: 320,
    stamina: 140,
    maxStamina: 140,
    gold: 215000,
    wood: 145000,
    stone: 90000,
    iron: 55000,
    food: 16500,
    forgingStones: 48,
    recruitTickets: 5,
    pityCounter: 0,
    squadSizeTechLv: 1, // 初始已扩编至 15 兵，下一步可升至 20 -> 25 -> 30 兵
    talismans: [
      generateTalisman('purple', 'init_tal_1', 'lvbu'),
      generateTalisman('blue', 'init_tal_2', 'caoren'),
      generateTalisman('orange', 'init_tal_3'),
    ],
    claimedBondIds: [],
    ingots: 1680,
    soulStones: 240,
    expPills: 35,
    tigerTallies: 3,
    heroSouls: {
      zhugeliang: 100,
      caiyan: 40,
      lvbu: 50,
      caoren: 40,
    },
    equipmentBag: [
      { ...STARTER_EQUIP_POOL[2] },
      { ...STARTER_EQUIP_POOL[6] },
      { ...STARTER_EQUIP_POOL[10] },
      { ...STARTER_EQUIP_POOL[14] },
    ],
    buildings: {
      palace: 5,
      barracks: 4,
      stratagemHall: 3,
      starAltar: 3,
      postStation: 3,
      baguaAltar: 2,
      drumTower: 2,
      treasury: 3,
      workshop: 2,
      house: 4,
      lumberMill: 4,
      quarry: 3,
      ironMine: 3,
    },
    stratagemLevels: {
      jiedongfeng: 3,
      meirenji: 2,
      jijiangfa: 2,
      huatuoshenfang: 2,
      huanbingzhiji: 2,
      jiangjijiuji: 1,
      caochuanjiejian: 1,
    },
    equippedStratagems: ['jiedongfeng', 'meirenji', 'jijiangfa', 'huatuoshenfang'],
    unlockedTroops: [
      'shield_base',
      'shield_big',
      'infantry_base',
      'infantry_heavy',
      'spear_base',
      'spear_heavy',
      'cavalry_base',
      'cavalry_heavy',
      'archer_base',
      'archer_liannu',
      'mage_base',
      'mage_junshi',
      'healer_base',
      'healer_yuyi',
      'horsearcher_base',
      'horsearcher_lieshe',
    ],
    troopLevels: {
      shield: 3,
      infantry: 3,
      spear: 3,
      cavalry: 3,
      archer: 3,
      mage: 3,
      healer: 3,
      horsearcher: 3,
    },
    heroes,
    formation,
    defenseFormation: formation.map((s) => ({ ...s })),
    conqueredCityIds: ['yingchuan', 'chenliu'],
    siegeCityIds: ['chenliu'],
    visitedHeroes: {},
    campaignStars: {},
    claimedCampaignChests: [],
    clearedDrills: [],
    sevenDayClaimed: [],
    claimedTaskIds: [],
    dailyBattleWins: 0,
    dailyChestClaimed: false,
    firstGiftClaimed: false,
    peaceShieldUntil: 0,
    battleLogs: [],
    legionName: '',
    legionBanner: 'shu',
    legionTechLv: 0,
    lastCollectTime: Date.now(),
    activeBattleCityId: 'xuchang',
  };
}

const ORDER_INTERVAL = 5 * 60 * 1000;

function localDay(now: number) {
  const date = new Date(now);
  return new Date(now - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function refreshClock(state: PlayerState, now = Date.now()): PlayerState {
  const day = localDay(now);
  const changed = day !== state.dailyDate;
  const elapsed = Math.floor((now - state.staminaUpdatedAt) / ORDER_INTERVAL);
  if (!changed && elapsed >= 0 && (elapsed === 0 || state.stamina >= state.maxStamina)) return state;
  const stamina = Math.min(state.maxStamina, state.stamina + Math.max(0, elapsed));
  return {
    ...state,
    ...(changed ? { dailyDate: day, dailyBattleWins: 0, dailyChestClaimed: false, salaryClaimed: false } : {}),
    stamina,
    staminaUpdatedAt: elapsed < 0 || stamina === state.maxStamina ? now : state.staminaUpdatedAt + elapsed * ORDER_INTERVAL,
  };
}

export function spendOrders(state: PlayerState, cost: number) {
  return {
    stamina: Math.max(0, state.stamina - cost),
    staminaUpdatedAt: state.stamina >= state.maxStamina ? Date.now() : state.staminaUpdatedAt,
  };
}

export function normalizePlayerState(
  parsed: Partial<PlayerState> | null | undefined,
  fallback: PlayerState = createInitialPlayerState()
): PlayerState {
  if (!parsed || !parsed.heroes || !parsed.buildings) return fallback;
  const baseFormation = parsed.formation ?? fallback.formation;
  return {
    ...fallback,
    ...parsed,
    buildings: { ...fallback.buildings, ...parsed.buildings },
    troopLevels: { ...fallback.troopLevels, ...(parsed.troopLevels ?? {}) },
    heroSouls: { ...fallback.heroSouls, ...(parsed.heroSouls ?? {}) },
    defenseFormation:
      parsed.defenseFormation && parsed.defenseFormation.length > 0
        ? parsed.defenseFormation
        : baseFormation.map((s) => ({ ...s })),
    siegeCityIds: parsed.siegeCityIds ?? fallback.siegeCityIds,
    battleLogs: Array.isArray(parsed.battleLogs)
      ? parsed.battleLogs.filter(
          (log): log is NonNullable<PlayerState['battleLogs'][number]> =>
            Boolean(log) && typeof log.id === 'string' && !log.id.startsWith('log_init_')
        )
      : [],
    equipmentBag: parsed.equipmentBag ?? fallback.equipmentBag,
    campaignStars: parsed.campaignStars ?? fallback.campaignStars,
    claimedCampaignChests: parsed.claimedCampaignChests ?? [],
    clearedDrills: parsed.clearedDrills ?? [],
    sevenDayClaimed: parsed.sevenDayClaimed ?? [],
    claimedTaskIds: parsed.claimedTaskIds ?? [],
    food: parsed.food ?? fallback.food,
    forgingStones: parsed.forgingStones ?? fallback.forgingStones,
    recruitTickets: parsed.recruitTickets ?? fallback.recruitTickets,
    pityCounter: parsed.pityCounter ?? fallback.pityCounter,
    squadSizeTechLv: parsed.squadSizeTechLv ?? fallback.squadSizeTechLv,
    talismans: parsed.talismans ?? fallback.talismans,
    claimedBondIds: parsed.claimedBondIds ?? [],
  };
}

export function loadPlayerState(): PlayerState {
  const init = createInitialPlayerState();
  const { data: parsed } = gameSaveManager.load(() => init);
  return normalizePlayerState(parsed, init);
}

export function savePlayerState(state: PlayerState) {
  gameSaveManager.save(state);
}

export function resetPlayerState(): PlayerState {
  gameSaveManager.clear();
  const init = createInitialPlayerState();
  savePlayerState(init);
  return init;
}

/** 计算当前军团扩编科技对应的每将带兵数（10 -> 15 -> 20 -> 25 -> 30） */
export function getSquadSizeByTech(squadSizeTechLv = 1): number {
  const safeLv =
    typeof squadSizeTechLv === 'number' && Number.isFinite(squadSizeTechLv)
      ? Math.floor(squadSizeTechLv)
      : 0;
  const idx = Math.max(0, Math.min(SQUAD_EXPANSION_TIERS.length - 1, safeLv));
  return SQUAD_EXPANSION_TIERS[idx].soldierCount;
}

/** 计算当前已集齐羁绊的全局永久加成 */
export function computeActiveBondBonuses(state: PlayerState) {
  let atkPct = 0;
  let hpPct = 0;
  let defPct = 0;
  let critPct = 0;
  let unlockedCount = 0;

  for (const b of HERO_BONDS) {
    const unlocked = b.heroIds.every((id) => Boolean(state.heroes[id]));
    if (unlocked) {
      unlockedCount++;
      atkPct += b.bonuses.atkPct || 0;
      hpPct += b.bonuses.hpPct || 0;
      defPct += b.bonuses.defPct || 0;
      critPct += b.bonuses.critPct || 0;
    }
  }
  return { atkPct, hpPct, defPct, critPct, unlockedCount, totalCount: HERO_BONDS.length };
}

/** 汇总某武将所装备兵符的全部随机词条数值 */
export function getHeroTalismanBonuses(
  state: PlayerState | undefined,
  heroId: string
): Record<TalismanAffixKey, number> {
  const out: Record<TalismanAffixKey, number> = {
    cavChargeDmg: 0,
    startRagePct: 0,
    arrowReflectChance: 0,
    critRatePct: 0,
    cavMoveSpeedPct: 0,
    lifestealPct: 0,
    squadHpPct: 0,
    squadAtkPct: 0,
    archerDmgPct: 0,
    skillCooldownPct: 0,
  };
  if (!state) return out;
  const tal = (state.talismans || []).find((t) => t.equippedHeroId === heroId);
  if (!tal) return out;
  for (const af of tal.affixes) {
    out[af.key] = (out[af.key] || 0) + af.value;
  }
  return out;
}

/** 生成随机暗黑词条兵符（严格读取 src/config/lootTable.ts） */
export function generateTalisman(
  rarity: TalismanRarity,
  idOverride?: string,
  equippedHeroId?: string,
  rng: () => number = Math.random
): TalismanItem {
  const meta = TALISMAN_RARITY_META[rarity];
  const count =
    meta.affixCountMin +
    Math.floor(rng() * (meta.affixCountMax - meta.affixCountMin + 1));
  const pool = [...TALISMAN_AFFIX_POOL];
  const affixes: TalismanAffix[] = [];

  for (let i = 0; i < count && pool.length > 0; i++) {
    const totalW = pool.reduce((s, a) => s + a.weight, 0);
    let r = rng() * totalW;
    let pickIdx = 0;
    for (let j = 0; j < pool.length; j++) {
      r -= pool[j].weight;
      if (r <= 0) {
        pickIdx = j;
        break;
      }
    }
    const def = pool.splice(pickIdx, 1)[0];
    const raw = def.baseMin + rng() * (def.baseMax - def.baseMin);
    const value = Math.max(1, Math.round(raw * meta.affixMult));
    affixes.push({
      key: def.key,
      value,
      text: def.template.replace('{v}', String(value)),
    });
  }

  const prefixes = TALISMAN_NAME_PREFIXES[rarity];
  const name = prefixes[Math.floor(rng() * prefixes.length)];
  return {
    id: idOverride || `tal_${Date.now()}_${Math.floor(rng() * 100000)}`,
    name,
    rarity,
    affixes,
    equippedHeroId,
  };
}

/** 按配置表权重抽取品质 */
export function rollTalismanRarity(
  weights: Record<TalismanRarity, number>,
  rng: () => number = Math.random
): TalismanRarity {
  const total = TALISMAN_RARITY_ORDER.reduce((s, r) => s + (weights[r] || 0), 0);
  let roll = rng() * total;
  for (const r of TALISMAN_RARITY_ORDER) {
    roll -= weights[r] || 0;
    if (roll <= 0) return r;
  }
  return 'blue';
}

export interface BattleLootRoll {
  forgingStones: number;
  droppedTalisman?: TalismanItem;
  surpriseDrop?: {
    kind: 'high_talisman' | 'hero_shards';
    label: string;
    talisman?: TalismanItem;
    heroId?: string;
    shards?: number;
  };
}

/** 战后/扫荡按 lootTable.ts 抽取暗黑兵符、锻造石与 1%~3% 惊喜爆率 */
export function rollBattleLoot(
  source: LootSourceType,
  rng: () => number = Math.random
): BattleLootRoll {
  const cfg = LOOT_DROP_TABLES[source];
  const forgingStones =
    cfg.forgingStonesMin +
    Math.floor(rng() * (cfg.forgingStonesMax - cfg.forgingStonesMin + 1));

  let droppedTalisman: TalismanItem | undefined;
  if (rng() < cfg.talismanDropChance) {
    const rarity = rollTalismanRarity(cfg.rarityWeights, rng);
    droppedTalisman = generateTalisman(rarity, undefined, undefined, rng);
  }

  let surpriseDrop: BattleLootRoll['surpriseDrop'];
  if (rng() < cfg.surpriseChance) {
    if (rng() < 0.5) {
      const highRarity: TalismanRarity = rng() < 0.35 ? 'orange' : 'purple';
      const tal = generateTalisman(highRarity, undefined, undefined, rng);
      surpriseDrop = {
        kind: 'high_talisman',
        label: `欧皇降临！意外爆出【${TALISMAN_RARITY_META[highRarity].name} · ${tal.name}】！`,
        talisman: tal,
      };
    } else {
      const purples = HERO_LIST.filter((h) => h.quality === 'purple' && h.id !== 'simahui');
      const hero = purples[Math.floor(rng() * purples.length)] || HERO_LIST[0];
      surpriseDrop = {
        kind: 'hero_shards',
        label: `鸿运当头！额外暴击掉落【${hero.name}】将魂碎片 ×${cfg.surpriseShardBonus}！`,
        heroId: hero.id,
        shards: cfg.surpriseShardBonus,
      };
    }
  }

  return { forgingStones, droppedTalisman, surpriseDrop };
}

/** 计算单个武将的完整战斗面板（含等级、星级、专属技能、橙将觉醒、被动、装备、兵符词条、羁绊、扩编科技） */
export function computeHeroStats(
  owned: OwnedHero,
  troopLevelOverride?: number,
  legionTechLv = 0,
  squadSizeTechLv = 1,
  stateForBonuses?: PlayerState
) {
  const tpl = HERO_TEMPLATES[owned.templateId];
  if (!tpl) {
    return {
      hp: 5000, atk: 200, def: 30, dodge: 10, crit: 10, spd: 1,
      soldierCount: getSquadSizeByTech(squadSizeTechLv), troopAtkPct: 0, troopHpPct: 0, power: 800,
    };
  }
  const lvScale = 1 + (owned.level - 1) * 0.11;
  const starScale = 1 + (owned.stars - 1) * 0.18;
  const skillLv = owned.skillLevel || 1;
  const skillPowerBonus = (skillLv - 1) * HERO_SKILL_UPGRADE_CONFIG.bonusPerLevel;
  // 紫四星觉醒升橙将
  const awakenScale = owned.awakened ? 1.16 : 1.0;
  const techBonus = legionTechLv * 0.02;

  const bondBonuses = stateForBonuses ? computeActiveBondBonuses(stateForBonuses) : null;
  const talBonuses = getHeroTalismanBonuses(stateForBonuses, owned.templateId);
  const equipSetBonuses = computeHeroEquipSetBonuses(owned.equipment);

  let hpPct = techBonus + (bondBonuses ? bondBonuses.hpPct / 100 : 0) + talBonuses.squadHpPct / 100 + equipSetBonuses.hpPct;
  let atkPct = techBonus + (bondBonuses ? bondBonuses.atkPct / 100 : 0) + talBonuses.squadAtkPct / 100 + equipSetBonuses.atkPct;
  let defPct = techBonus + (bondBonuses ? bondBonuses.defPct / 100 : 0) + equipSetBonuses.defPct;
  let critBonus = (bondBonuses ? bondBonuses.critPct : 0) + talBonuses.critRatePct + equipSetBonuses.crit;
  let dodgeBonus = 0;
  let spdPct = (owned.awakened ? 0.08 : 0) + equipSetBonuses.spdPct;
  let troopAtkPct =
    (owned.awakened ? 0.4 : owned.stars * 0.075) +
    techBonus +
    (bondBonuses ? bondBonuses.atkPct / 100 : 0) +
    talBonuses.squadAtkPct / 100 +
    equipSetBonuses.troopAtkPct;
  let troopHpPct =
    (owned.awakened ? 0.4 : owned.stars * 0.075) +
    techBonus +
    (bondBonuses ? bondBonuses.hpPct / 100 : 0) +
    talBonuses.squadHpPct / 100 +
    equipSetBonuses.troopHpPct;

  for (const p of tpl.passives) {
    if (owned.level >= p.unlockLv && p.statBonus) {
      hpPct += p.statBonus.hpPct || 0;
      atkPct += p.statBonus.atkPct || 0;
      defPct += p.statBonus.defPct || 0;
      critBonus += p.statBonus.crit || 0;
      dodgeBonus += p.statBonus.dodge || 0;
      spdPct += p.statBonus.spdPct || 0;
      troopAtkPct += p.statBonus.troopAtkPct || 0;
      troopHpPct += p.statBonus.troopHpPct || 0;
    }
  }

  let eqHp = 0;
  let eqAtk = 0;
  let eqDef = 0;
  let eqCrit = 0;
  let eqDodge = 0;
  Object.values(owned.equipment).forEach((eq) => {
    if (!eq) return;
    const enhMult = 1 + (eq.enhanceLv || 0) * 0.14;
    eqHp += Math.round((eq.hp || 0) * enhMult);
    eqAtk += Math.round((eq.atk || 0) * enhMult);
    eqDef += Math.round((eq.def || 0) * enhMult);
    eqCrit += eq.crit || 0;
    eqDodge += eq.dodge || 0;
  });

  const hp = Math.round(tpl.baseHp * lvScale * starScale * awakenScale * (1 + hpPct) + eqHp);
  const atk = Math.round(tpl.baseAtk * lvScale * starScale * awakenScale * (1 + atkPct + skillPowerBonus * 0.25) + eqAtk);
  const def = Math.round(tpl.baseDef * lvScale * starScale * awakenScale * (1 + defPct) + eqDef);
  const dodge = Math.min(65, Math.round(tpl.baseDodge + dodgeBonus + eqDodge));
  const crit = Math.min(85, Math.round(tpl.baseCrit + critBonus + eqCrit));
  const spd = Number((tpl.baseSpd * (1 + spdPct)).toFixed(2));
  const soldierCount = getSquadSizeByTech(stateForBonuses?.squadSizeTechLv ?? squadSizeTechLv);

  const troopDef = TROOPS[owned.troopId] || TROOPS[tpl.defaultTroopId];
  const troopLv = troopLevelOverride ?? owned.troopLevel;
  const troopLvMult = 1 + (troopLv - 1) * 0.08;
  const power = Math.round(
    hp * 0.045 +
      atk * 1.45 +
      def * 3.8 +
      soldierCount * (troopDef.hp * troopLvMult * (1 + troopHpPct) * 0.03 + troopDef.atk * troopLvMult * (1 + troopAtkPct) * 0.5)
  );

  return {
    hp,
    atk,
    def,
    dodge,
    crit,
    spd,
    soldierCount,
    troopAtkPct,
    troopHpPct,
    power,
  };
}

export function computeSlotsPower(state: PlayerState, slots: FormationSlot[]): number {
  let total = 0;
  for (const slot of slots) {
    const h = state.heroes[slot.heroId];
    if (!h) continue;
    const tpl = HERO_TEMPLATES[h.templateId];
    if (!tpl) continue;
    const troopLv = state.troopLevels[tpl.category] || h.troopLevel;
    total += computeHeroStats(h, troopLv, state.legionTechLv || 0, state.squadSizeTechLv ?? 1, state).power;
  }
  return total;
}

export function computeFormationPower(state: PlayerState): number {
  return computeSlotsPower(state, state.formation);
}

export function computeDefensePower(state: PlayerState): number {
  return computeSlotsPower(state, state.defenseFormation?.length ? state.defenseFormation : state.formation);
}

export function getHeroExpToNextLevel(level: number): number {
  return Math.round(280 * Math.pow(1.22, level - 1));
}

export function getLordExpToNextLevel(level: number): number {
  return Math.round(500 * Math.pow(1.25, level - 1));
}

/** 将星台招募逻辑（带 10 抽保底紫/橙神将钩子！）——重复武将转化为 20~30 同名将魂 */
export function rollRecruitHero(
  tier: 'common' | 'fine' | 'legend',
  ownedHeroes: Record<string, OwnedHero>,
  pityCounter = 0
): { heroId: string; isDuplicate: boolean; soulsGained: number; hitPity: boolean; nextPityCounter: number } {
  const nextCount = pityCounter + 1;
  const hitPity = nextCount >= GACHA_PITY_CONFIG.pityThreshold;
  const r = Math.random();
  let targetQuality: 'green' | 'blue' | 'purple' = 'green';
  if (hitPity) {
    targetQuality = 'purple';
  } else if (tier === 'legend') {
    targetQuality = r < 0.72 ? 'purple' : 'blue';
  } else if (tier === 'fine') {
    targetQuality = r < 0.25 ? 'purple' : r < 0.78 ? 'blue' : 'green';
  } else {
    targetQuality = r < 0.06 ? 'purple' : r < 0.35 ? 'blue' : 'green';
  }

  const pool = HERO_LIST.filter((h) => h.quality === targetQuality && h.id !== 'simahui');
  const unowned = pool.filter((h) => !ownedHeroes[h.id]);
  const pickPool = unowned.length > 0 && Math.random() < 0.75 ? unowned : pool;
  const chosen = pickPool[Math.floor(Math.random() * pickPool.length)] || HERO_LIST[0];
  const isDup = Boolean(ownedHeroes[chosen.id]);
  return {
    heroId: chosen.id,
    isDuplicate: isDup,
    soulsGained: isDup ? (targetQuality === 'purple' ? 30 : 20) : 0,
    hitPity,
    nextPityCounter: targetQuality === 'purple' ? 0 : nextCount,
  };
}

export function getCityProductionPerMin(state: PlayerState) {
  const citiesBonus = 1 + state.conqueredCityIds.length * 0.12;
  return {
    gold: Math.round((320 + state.buildings.house * 240) * citiesBonus),
    wood: Math.round((220 + state.buildings.lumberMill * 180) * citiesBonus),
    stone: Math.round((140 + state.buildings.quarry * 125) * citiesBonus),
    iron: Math.round((90 + state.buildings.ironMine * 85) * citiesBonus),
  };
}

export function getMaxFormationLimit(state: PlayerState): number {
  return getMaxDeploySlots(state.buildings.palace, state.buildings.drumTower || 1);
}

export function getTroopLevelForCategory(state: PlayerState, cat: BaseTroopCategory): number {
  return state.troopLevels[cat] || 1;
}
