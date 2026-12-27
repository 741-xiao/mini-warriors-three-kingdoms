/**
 * 独立数值配置文件：暗黑式兵符/宝物掉落率、6 阶品质权重、随机词条池、洗练费用与惊喜爆率
 * 修改本文件即可在浏览器实时微调掉率、词条数值区间与洗练手感。
 */

export type TalismanRarity = 'white' | 'green' | 'blue' | 'purple' | 'orange' | 'red';

export type TalismanAffixKey =
  | 'cavChargeDmg'
  | 'startRagePct'
  | 'arrowReflectChance'
  | 'critRatePct'
  | 'cavMoveSpeedPct'
  | 'lifestealPct'
  | 'squadHpPct'
  | 'squadAtkPct'
  | 'archerDmgPct'
  | 'skillCooldownPct';

export interface TalismanAffixDef {
  key: TalismanAffixKey;
  label: string;
  /** 格式化展示模板，{v} 会替换为随机值 */
  template: string;
  /** 白色品质基础数值区间，高品质自动乘以 rarity.affixMult */
  baseMin: number;
  baseMax: number;
  weight: number;
}

export interface TalismanRarityMeta {
  id: TalismanRarity;
  name: string;
  color: string;
  bg: string;
  border: string;
  affixCountMin: number;
  affixCountMax: number;
  affixMult: number;
  salvageStones: number;
  salvageGold: number;
}

export const TALISMAN_RARITY_ORDER: TalismanRarity[] = [
  'white',
  'green',
  'blue',
  'purple',
  'orange',
  'red',
];

export const TALISMAN_RARITY_META: Record<TalismanRarity, TalismanRarityMeta> = {
  white: {
    id: 'white',
    name: '凡品',
    color: '#e5e7eb',
    bg: '#374151',
    border: '#9ca3af',
    affixCountMin: 2,
    affixCountMax: 2,
    affixMult: 1.0,
    salvageStones: 2,
    salvageGold: 600,
  },
  green: {
    id: 'green',
    name: '良品',
    color: '#4ade80',
    bg: '#14532d',
    border: '#22c55e',
    affixCountMin: 2,
    affixCountMax: 2,
    affixMult: 1.25,
    salvageStones: 4,
    salvageGold: 1200,
  },
  blue: {
    id: 'blue',
    name: '精良',
    color: '#60a5fa',
    bg: '#1e3a8a',
    border: '#3b82f6',
    affixCountMin: 2,
    affixCountMax: 3,
    affixMult: 1.55,
    salvageStones: 8,
    salvageGold: 2600,
  },
  purple: {
    id: 'purple',
    name: '史诗',
    color: '#c084fc',
    bg: '#4c1d95',
    border: '#a855f7',
    affixCountMin: 3,
    affixCountMax: 3,
    affixMult: 1.95,
    salvageStones: 16,
    salvageGold: 5500,
  },
  orange: {
    id: 'orange',
    name: '传说',
    color: '#fb923c',
    bg: '#7c2d12',
    border: '#f97316',
    affixCountMin: 3,
    affixCountMax: 4,
    affixMult: 2.45,
    salvageStones: 32,
    salvageGold: 12000,
  },
  red: {
    id: 'red',
    name: '无双红符',
    color: '#f87171',
    bg: '#7f1d1d',
    border: '#ef4444',
    affixCountMin: 4,
    affixCountMax: 4,
    affixMult: 3.1,
    salvageStones: 65,
    salvageGold: 28000,
  },
};

export const TALISMAN_NAME_PREFIXES: Record<TalismanRarity, string[]> = {
  white: ['粗糙木符', '军卒铜符', '旧铁兵印'],
  green: ['青铜虎符', '百夫长印', '校尉兵牌'],
  blue: ['玄铁将印', '破阵虎符', '骁骑兵符'],
  purple: ['紫金龙纹符', '虎贲督军印', '镇军兵符'],
  orange: ['传国鎏金符', '霸王破阵印', '神威天将符'],
  red: ['赤霄无双虎符', '武圣青龙兵符', '鬼神霸业圣印'],
};

/** 暗黑式随机词条池（2~4 条随机抽取） */
export const TALISMAN_AFFIX_POOL: TalismanAffixDef[] = [
  {
    key: 'cavChargeDmg',
    label: '骑兵冲锋',
    template: '所率领骑兵冲锋伤害 +{v}%',
    baseMin: 6,
    baseMax: 10,
    weight: 12,
  },
  {
    key: 'startRagePct',
    label: '开局怒气',
    template: '开局己方全军怒气 +{v}%',
    baseMin: 8,
    baseMax: 14,
    weight: 10,
  },
  {
    key: 'arrowReflectChance',
    label: '反箭护体',
    template: '受到弓箭伤害有 {v}% 概率反弹',
    baseMin: 5,
    baseMax: 9,
    weight: 10,
  },
  {
    key: 'critRatePct',
    label: '狂暴会心',
    template: '本方阵暴击率 +{v}%',
    baseMin: 4,
    baseMax: 8,
    weight: 12,
  },
  {
    key: 'cavMoveSpeedPct',
    label: '疾风驰骋',
    template: '所率领骑兵移速 +{v}%',
    baseMin: 5,
    baseMax: 9,
    weight: 10,
  },
  {
    key: 'lifestealPct',
    label: '嗜血战意',
    template: '方阵造成伤害吸取 {v}% 生命',
    baseMin: 3,
    baseMax: 6,
    weight: 9,
  },
  {
    key: 'squadHpPct',
    label: '铁壁军魂',
    template: '所率领方阵最大生命 +{v}%',
    baseMin: 5,
    baseMax: 10,
    weight: 14,
  },
  {
    key: 'squadAtkPct',
    label: '锐卒锋芒',
    template: '所率领方阵攻击力 +{v}%',
    baseMin: 5,
    baseMax: 10,
    weight: 14,
  },
  {
    key: 'archerDmgPct',
    label: '穿云箭术',
    template: '弓兵与策士远程伤害 +{v}%',
    baseMin: 6,
    baseMax: 11,
    weight: 11,
  },
  {
    key: 'skillCooldownPct',
    label: '妙算急策',
    template: '武将专属技能冷却缩减 {v}%',
    baseMin: 4,
    baseMax: 8,
    weight: 9,
  },
];

/** 不同副本来源的兵符掉落概率与品质权重 */
export type LootSourceType = 'normal' | 'boss' | 'tower' | 'towerBoss' | 'encounter' | 'sweep';

export const LOOT_DROP_TABLES: Record<
  LootSourceType,
  {
    talismanDropChance: number; // 0~1
    rarityWeights: Record<TalismanRarity, number>;
    forgingStonesMin: number;
    forgingStonesMax: number;
    /** 低概率惊喜爆率（1%~3% 爆出高阶紫/橙兵符或整卡碎片大礼！） */
    surpriseChance: number;
    surpriseShardBonus: number;
  }
> = {
  normal: {
    talismanDropChance: 0.65,
    rarityWeights: { white: 34, green: 34, blue: 21, purple: 8, orange: 2.5, red: 0.5 },
    forgingStonesMin: 2,
    forgingStonesMax: 5,
    surpriseChance: 0.03, // 3% 惊喜爆紫/橙或30碎片
    surpriseShardBonus: 30,
  },
  sweep: {
    talismanDropChance: 0.72,
    rarityWeights: { white: 28, green: 34, blue: 24, purple: 10, orange: 3.2, red: 0.8 },
    forgingStonesMin: 3,
    forgingStonesMax: 6,
    surpriseChance: 0.03,
    surpriseShardBonus: 30,
  },
  boss: {
    talismanDropChance: 1.0,
    rarityWeights: { white: 0, green: 15, blue: 35, purple: 32, orange: 14, red: 4 },
    forgingStonesMin: 6,
    forgingStonesMax: 12,
    surpriseChance: 0.08,
    surpriseShardBonus: 40,
  },
  tower: {
    talismanDropChance: 0.85,
    rarityWeights: { white: 0, green: 12, blue: 32, purple: 34, orange: 17, red: 5 },
    forgingStonesMin: 5,
    forgingStonesMax: 10,
    surpriseChance: 0.05,
    surpriseShardBonus: 30,
  },
  towerBoss: {
    talismanDropChance: 1.0,
    rarityWeights: { white: 0, green: 0, blue: 15, purple: 38, orange: 33, red: 14 },
    forgingStonesMin: 12,
    forgingStonesMax: 22,
    surpriseChance: 0.15,
    surpriseShardBonus: 50,
  },
  encounter: {
    talismanDropChance: 0.95,
    rarityWeights: { white: 0, green: 10, blue: 28, purple: 36, orange: 20, red: 6 },
    forgingStonesMin: 8,
    forgingStonesMax: 16,
    surpriseChance: 0.1,
    surpriseShardBonus: 35,
  },
};

/** 词条洗练费用配置 */
export const REFORGE_COST_CONFIG: Record<TalismanRarity, { gold: number; forgingStones: number }> = {
  white: { gold: 1200, forgingStones: 2 },
  green: { gold: 2400, forgingStones: 3 },
  blue: { gold: 4800, forgingStones: 5 },
  purple: { gold: 9500, forgingStones: 8 },
  orange: { gold: 18000, forgingStones: 14 },
  red: { gold: 32000, forgingStones: 22 },
};
