/**
 * 独立数值配置文件：所有养成消耗、带兵扩编科技、技能升级与抽卡保底规则
 * 可直接修改此处数值并在浏览器实时热更新调优曲线，无需改动任何业务逻辑代码。
 */

export interface SquadExpansionTier {
  level: number;
  name: string;
  soldierCount: number; // 10 -> 15 -> 20 -> 25 -> 30
  costGold: number;
  costFood: number;
  reqPalaceLv: number;
  desc: string;
}

/** 兵团扩编科技阶梯（视觉压迫感核心：10 -> 15 -> 20 -> 25 -> 30 人） */
export const SQUAD_EXPANSION_TIERS: SquadExpansionTier[] = [
  {
    level: 0,
    name: '初建什伍',
    soldierCount: 10,
    costGold: 0,
    costFood: 0,
    reqPalaceLv: 1,
    desc: '基础建制，每员武将统率 10 名精兵。',
  },
  {
    level: 1,
    name: '扩编队率',
    soldierCount: 15,
    costGold: 12000,
    costFood: 800,
    reqPalaceLv: 2,
    desc: '全军方阵扩充至 15 兵，前排抗压显著提升。',
  },
  {
    level: 2,
    name: '百战屯长',
    soldierCount: 20,
    costGold: 36000,
    costFood: 2200,
    reqPalaceLv: 4,
    desc: '全军方阵扩充至 20 兵，冲锋与齐射火力倍增。',
  },
  {
    level: 3,
    name: '虎贲曲部',
    soldierCount: 25,
    costGold: 85000,
    costFood: 5500,
    reqPalaceLv: 6,
    desc: '全军方阵扩充至 25 兵，千军压境势不可挡。',
  },
  {
    level: 4,
    name: '无双大营',
    soldierCount: 30,
    costGold: 180000,
    costFood: 12000,
    reqPalaceLv: 8,
    desc: '终极满编！每名武将率领 30 名悍卒，尽显千人同屏压迫感。',
  },
];

/** 武将升星消耗（同名将魂碎片 + 紫色升星魂石，升星解锁关键被动） */
export const HERO_STAR_UP_COSTS: Record<
  number,
  { shards: number; soulStones: number; gold: number; passiveUnlockHint: string }
> = {
  1: { shards: 15, soulStones: 20, gold: 5000, passiveUnlockHint: '升至 2★：强化基础六维 +18%' },
  2: { shards: 30, soulStones: 45, gold: 14000, passiveUnlockHint: '升至 3★：解锁第二战场被动技能' },
  3: { shards: 55, soulStones: 80, gold: 32000, passiveUnlockHint: '升至 4★：解锁终极被动并开启橙将觉醒资格' },
  4: { shards: 90, soulStones: 140, gold: 65000, passiveUnlockHint: '升至 5★：满星神将，技能倍率额外 +25%' },
};

/** 武将专属技能升级配置（1 ~ 15 级） */
export const HERO_SKILL_UPGRADE_CONFIG = {
  maxLevel: 15,
  getCostGold: (curLv: number) => Math.round(2800 * Math.pow(1.36, curLv - 1)),
  getCostFood: (curLv: number) => Math.round(160 * Math.pow(1.28, curLv - 1)),
  /** 每升 1 级专属技能带来的伤害/治疗倍率加成 */
  bonusPerLevel: 0.08,
};

/** 招贤抽卡与保底机制配置（“还差 X 抽必出紫/橙神将！”） */
export const GACHA_PITY_CONFIG = {
  pityThreshold: 10, // 每 10 抽必出高阶紫/橙神将
  commonGoldCost: 8000,
  fineGoldCost: 28000,
  legendIngotCost: 180,
  ticketTier: 'legend' as const,
};
