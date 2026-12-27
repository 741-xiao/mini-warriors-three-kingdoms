/**
 * 独立数值配置文件：1:1 复刻《小小军团：合战三国》原作装备系统
 * - 四大部位：武器(weapon)、头盔(helmet)、护甲(armor)、战靴(boots)
 * - 四阶星级品质：1★绿(虎贲套) / 2★蓝(明光套) / 3★紫(青龙名将套) / 4★橙(无双神将套)
 * - 支持 2件套 / 4件套 套装激活、兵工坊打造、3合1 合成升星、单件精炼升星与熔炉分解
 */

import { EquipmentAppearanceId, EquipmentItem, HeroQuality } from '../types/game';

export type EquipSlot = 'weapon' | 'helmet' | 'armor' | 'boots';

export const EQUIP_SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '武器',
  helmet: '头盔',
  armor: '护甲',
  boots: '战靴',
};

export interface EquipSetBonusDef {
  id: 'huben' | 'mingguang' | 'qinglong' | 'wushuang';
  name: string;
  quality: HeroQuality;
  star: 1 | 2 | 3 | 4;
  twoPieceDesc: string;
  fourPieceDesc: string;
  twoPieceBonus: {
    hpPct?: number;
    atkPct?: number;
    defPct?: number;
    crit?: number;
    spdPct?: number;
  };
  fourPieceBonus: {
    hpPct?: number;
    atkPct?: number;
    defPct?: number;
    crit?: number;
    spdPct?: number;
    troopAtkPct?: number;
    troopHpPct?: number;
  };
}

export const EQUIPMENT_SETS: Record<EquipSetBonusDef['id'], EquipSetBonusDef> = {
  huben: {
    id: 'huben',
    name: '虎贲初阶套',
    quality: 'green',
    star: 1,
    twoPieceDesc: '2件：生命 +6%',
    fourPieceDesc: '4件：攻击 +8%，军团攻血 +5%',
    twoPieceBonus: { hpPct: 0.06 },
    fourPieceBonus: { atkPct: 0.08, troopAtkPct: 0.05, troopHpPct: 0.05 },
  },
  mingguang: {
    id: 'mingguang',
    name: '明光精锐套',
    quality: 'blue',
    star: 2,
    twoPieceDesc: '2件：防御 +10%',
    fourPieceDesc: '4件：生命 +10%，攻击 +10%，军团攻血 +8%',
    twoPieceBonus: { defPct: 0.1 },
    fourPieceBonus: { hpPct: 0.1, atkPct: 0.1, troopAtkPct: 0.08, troopHpPct: 0.08 },
  },
  qinglong: {
    id: 'qinglong',
    name: '青龙名将套',
    quality: 'purple',
    star: 3,
    twoPieceDesc: '2件：攻击 +12%，暴击 +5',
    fourPieceDesc: '4件：全军攻血 +14%，防御 +12%',
    twoPieceBonus: { atkPct: 0.12, crit: 5 },
    fourPieceBonus: { defPct: 0.12, troopAtkPct: 0.14, troopHpPct: 0.14 },
  },
  wushuang: {
    id: 'wushuang',
    name: '无双神将套',
    quality: 'orange',
    star: 4,
    twoPieceDesc: '2件：攻击 +18%，暴击 +8',
    fourPieceDesc: '4件：攻速 +10%，全军攻血 +20%',
    twoPieceBonus: { atkPct: 0.18, crit: 8 },
    fourPieceBonus: { spdPct: 0.1, troopAtkPct: 0.2, troopHpPct: 0.2 },
  },
};

export const QUALITY_TO_STAR: Record<HeroQuality, 1 | 2 | 3 | 4> = {
  green: 1,
  blue: 2,
  purple: 3,
  orange: 4,
};

export const QUALITY_TO_SET_ID: Record<HeroQuality, EquipSetBonusDef['id']> = {
  green: 'huben',
  blue: 'mingguang',
  purple: 'qinglong',
  orange: 'wushuang',
};

export const NEXT_EQUIP_QUALITY: Partial<Record<HeroQuality, HeroQuality>> = {
  green: 'blue',
  blue: 'purple',
  purple: 'orange',
};


export const EQUIPMENT_APPEARANCE_META: Record<EquipmentAppearanceId, { name: string; accent: string }> = {
  bronze_han: { name: '汉室青铜', accent: '#c98245' },
  jade_dragon: { name: '青龙碧玉', accent: '#49c5ad' },
  crimson_flame: { name: '赤焰战纹', accent: '#e85845' },
  cloud_silver: { name: '云纹白银', accent: '#9fc8e8' },
  black_iron: { name: '玄铁夜行', accent: '#8e78c9' },
  phoenix_gold: { name: '凤翎鎏金', accent: '#f3bf55' },
};

export const EQUIPMENT_APPEARANCE_IDS = Object.keys(EQUIPMENT_APPEARANCE_META) as EquipmentAppearanceId[];

export const DEFAULT_EQUIPMENT_APPEARANCE: Record<HeroQuality, EquipmentAppearanceId> = {
  green: 'bronze_han',
  blue: 'jade_dragon',
  purple: 'cloud_silver',
  orange: 'phoenix_gold',
};

export function pickEquipmentAppearance(rng: () => number = Math.random): EquipmentAppearanceId {
  const index = Math.min(
    EQUIPMENT_APPEARANCE_IDS.length - 1,
    Math.max(0, Math.floor(rng() * EQUIPMENT_APPEARANCE_IDS.length)),
  );
  return EQUIPMENT_APPEARANCE_IDS[index] || 'bronze_han';
}

export function getEquipmentAppearanceName(
  appearance: EquipmentAppearanceId | undefined,
  quality?: HeroQuality,
): string {
  const id = appearance || (quality ? DEFAULT_EQUIPMENT_APPEARANCE[quality] : 'bronze_han');
  return EQUIPMENT_APPEARANCE_META[id].name;
}

/** 16 件原作经典四星阶梯装备母版 */
export const CANONICAL_EQUIPMENTS: EquipmentItem[] = [
  // 武器 (1★ ~ 4★)
  { id: 'eq_w1', slot: 'weapon', name: '百炼青铜剑', quality: 'green', star: 1, setId: 'huben', enhanceLv: 0, atk: 48, crit: 3 },
  { id: 'eq_w2', slot: 'weapon', name: '亮银破甲枪', quality: 'blue', star: 2, setId: 'mingguang', enhanceLv: 0, atk: 108, crit: 6 },
  { id: 'eq_w3', slot: 'weapon', name: '青龙偃月刀', quality: 'purple', star: 3, setId: 'qinglong', enhanceLv: 0, atk: 220, crit: 12 },
  { id: 'eq_w4', slot: 'weapon', name: '无双方天戟', quality: 'orange', star: 4, setId: 'wushuang', enhanceLv: 0, atk: 365, crit: 18 },
  // 头盔 (1★ ~ 4★)
  { id: 'eq_h1', slot: 'helmet', name: '熟铁兜鍪', quality: 'green', star: 1, setId: 'huben', enhanceLv: 0, hp: 580, def: 12 },
  { id: 'eq_h2', slot: 'helmet', name: '白银狮头盔', quality: 'blue', star: 2, setId: 'mingguang', enhanceLv: 0, hp: 1200, def: 24, dodge: 2 },
  { id: 'eq_h3', slot: 'helmet', name: '凤翅紫金冠', quality: 'purple', star: 3, setId: 'qinglong', enhanceLv: 0, hp: 2050, def: 38, dodge: 5 },
  { id: 'eq_h4', slot: 'helmet', name: '九天玄龙冕', quality: 'orange', star: 4, setId: 'wushuang', enhanceLv: 0, hp: 3300, def: 56, dodge: 9 },
  // 护甲 (1★ ~ 4★)
  { id: 'eq_a1', slot: 'armor', name: '犀皮扎甲', quality: 'green', star: 1, setId: 'huben', enhanceLv: 0, hp: 860, def: 18 },
  { id: 'eq_a2', slot: 'armor', name: '明光锁子甲', quality: 'blue', star: 2, setId: 'mingguang', enhanceLv: 0, hp: 1680, def: 36 },
  { id: 'eq_a3', slot: 'armor', name: '吞兽连环铠', quality: 'purple', star: 3, setId: 'qinglong', enhanceLv: 0, hp: 3150, def: 58 },
  { id: 'eq_a4', slot: 'armor', name: '黄金锁子甲', quality: 'orange', star: 4, setId: 'wushuang', enhanceLv: 0, hp: 5100, def: 88 },
  // 战靴 (1★ ~ 4★)
  { id: 'eq_b1', slot: 'boots', name: '行军快靴', quality: 'green', star: 1, setId: 'huben', enhanceLv: 0, hp: 460, dodge: 4 },
  { id: 'eq_b2', slot: 'boots', name: '虎皮战靴', quality: 'blue', star: 2, setId: 'mingguang', enhanceLv: 0, hp: 940, dodge: 7, crit: 2 },
  { id: 'eq_b3', slot: 'boots', name: '踏雪乌云靴', quality: 'purple', star: 3, setId: 'qinglong', enhanceLv: 0, hp: 1520, dodge: 12, crit: 5 },
  { id: 'eq_b4', slot: 'boots', name: '追风逐日靴', quality: 'orange', star: 4, setId: 'wushuang', enhanceLv: 0, hp: 2500, dodge: 17, crit: 9 },
];

/** 兵工坊打造各阶装备配置（随兵工坊等级解锁高星级打造权） */
export const WORKSHOP_FORGE_TIERS: {
  quality: HeroQuality;
  star: 1 | 2 | 3 | 4;
  label: string;
  reqWorkshopLv: number;
  costGold: number;
  costIron: number;
  costForgingStones: number;
  critUpgradeChance: number; // 大成功直接暴击高一星级概率
}[] = [
  { quality: 'green', star: 1, label: '1★ 凡铁打造（绿）', reqWorkshopLv: 1, costGold: 3500, costIron: 800, costForgingStones: 1, critUpgradeChance: 0.18 },
  { quality: 'blue', star: 2, label: '2★ 百炼精工（蓝）', reqWorkshopLv: 2, costGold: 9500, costIron: 2200, costForgingStones: 3, critUpgradeChance: 0.15 },
  { quality: 'purple', star: 3, label: '3★ 名匠锻造（紫）', reqWorkshopLv: 4, costGold: 26000, costIron: 5500, costForgingStones: 8, critUpgradeChance: 0.12 },
  { quality: 'orange', star: 4, label: '4★ 无双神铸（橙）', reqWorkshopLv: 6, costGold: 68000, costIron: 12000, costForgingStones: 18, critUpgradeChance: 0 },
];

/** 单件穿戴装备精炼升星费用（1★->2★->3★->4★） */
export const EQUIP_STAR_PROMOTE_COST: Record<
  'green' | 'blue' | 'purple',
  { nextQuality: HeroQuality; costGold: number; costIron: number; costForgingStones: number }
> = {
  green: { nextQuality: 'blue', costGold: 12000, costIron: 2500, costForgingStones: 5 },
  blue: { nextQuality: 'purple', costGold: 32000, costIron: 6000, costForgingStones: 12 },
  purple: { nextQuality: 'orange', costGold: 78000, costIron: 14000, costForgingStones: 26 },
};

/** 熔炉分解装备返还资源 */
export const EQUIP_SALVAGE_YIELD: Record<HeroQuality, { gold: number; iron: number; forgingStones: number }> = {
  green: { gold: 1200, iron: 450, forgingStones: 1 },
  blue: { gold: 3400, iron: 1200, forgingStones: 3 },
  purple: { gold: 9600, iron: 3200, forgingStones: 7 },
  orange: { gold: 24000, iron: 7500, forgingStones: 16 },
};

/** 根据品质与部位实例化一件带唯一 ID 的装备 */
export function createEquipmentInstance(
  slot: EquipSlot,
  quality: HeroQuality,
  enhanceLv = 0,
  rng: () => number = Math.random,
  appearance?: EquipmentAppearanceId,
): EquipmentItem {
  const tpl =
    CANONICAL_EQUIPMENTS.find((e) => e.slot === slot && e.quality === quality) ||
    CANONICAL_EQUIPMENTS[0];
  return {
    ...tpl,
    id: `${tpl.id}_${Date.now()}_${Math.floor(rng() * 100000)}`,
    star: QUALITY_TO_STAR[quality],
    setId: QUALITY_TO_SET_ID[quality],
    appearance: appearance || pickEquipmentAppearance(rng),
    enhanceLv,
  };
}

/** 计算单个武将当前已穿戴 4 件装备激活的 2件套 / 4件套 永久战斗属性 */
export function computeHeroEquipSetBonuses(equipment: {
  weapon?: EquipmentItem;
  helmet?: EquipmentItem;
  armor?: EquipmentItem;
  boots?: EquipmentItem;
}) {
  const counts: Record<string, number> = {};
  const list = Object.values(equipment).filter((e): e is EquipmentItem => Boolean(e));
  for (const eq of list) {
    const sid = eq.setId || QUALITY_TO_SET_ID[eq.quality];
    counts[sid] = (counts[sid] || 0) + 1;
  }

  let hpPct = 0;
  let atkPct = 0;
  let defPct = 0;
  let crit = 0;
  let spdPct = 0;
  let troopAtkPct = 0;
  let troopHpPct = 0;
  const activeSets: { set: EquipSetBonusDef; count: number; has2: boolean; has4: boolean }[] = [];

  for (const [sid, count] of Object.entries(counts)) {
    const def = EQUIPMENT_SETS[sid as EquipSetBonusDef['id']];
    if (!def) continue;
    const has2 = count >= 2;
    const has4 = count >= 4;
    if (has2) {
      hpPct += def.twoPieceBonus.hpPct || 0;
      atkPct += def.twoPieceBonus.atkPct || 0;
      defPct += def.twoPieceBonus.defPct || 0;
      crit += def.twoPieceBonus.crit || 0;
      spdPct += def.twoPieceBonus.spdPct || 0;
    }
    if (has4) {
      hpPct += def.fourPieceBonus.hpPct || 0;
      atkPct += def.fourPieceBonus.atkPct || 0;
      defPct += def.fourPieceBonus.defPct || 0;
      crit += def.fourPieceBonus.crit || 0;
      spdPct += def.fourPieceBonus.spdPct || 0;
      troopAtkPct += def.fourPieceBonus.troopAtkPct || 0;
      troopHpPct += def.fourPieceBonus.troopHpPct || 0;
    }
    activeSets.push({ set: def, count, has2, has4 });
  }

  activeSets.sort((a, b) => b.count - a.count || b.set.star - a.set.star);
  return { hpPct, atkPct, defPct, crit, spdPct, troopAtkPct, troopHpPct, activeSets };
}
