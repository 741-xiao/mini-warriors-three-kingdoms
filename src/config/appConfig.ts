/**
 * 应用全局配置、存档键、特性开关与跨模块共享的数值平衡常量。
 */

declare const __GAME_VERSION__: string;
declare const __GAME_UPDATE_URL__: string;
export const APP_VERSION = __GAME_VERSION__;
export const UPDATE_URL = __GAME_UPDATE_URL__;

export const APP_AUTHOR = 'smooth';
export const AUTHOR_URL = 'https://github.com/741-xiao';
export const PROJECT_URL = 'https://github.com/741-xiao/mini-warriors-three-kingdoms';

export const SAVE_KEYS = {
  CURRENT: 'mini_warriors_3k_save_v2',
  LEGACY_V1: 'mini_warriors_3k_save_v1',
  BACKUP: 'mini_warriors_3k_save_backup',
} as const;

export const FEATURE_FLAGS = {
  enableFixedTimestepBattle: true,
  enableEventBusAudio: true,
  enableDeterministicBattleRng: true,
} as const;

/** 战役难度收益倍率（普通 / 精英 / 困难） */
export const CAMPAIGN_DIFFICULTY_MULTIPLIERS = {
  normal: 1,
  elite: 1.6,
  hard: 2.3,
} as const;

/** 武将铜钱升级消耗曲线 */
export const HERO_LEVEL_COST = {
  baseGold: 1800,
  growthFactor: 1.22,
  getGoldCost: (level: number): number => Math.round(1800 * Math.pow(1.22, level - 1)),
} as const;

/** 紫四星武将觉醒升橙将消耗 */
export const HERO_AWAKEN_COST = {
  soulStones: 160,
  heroSouls: 80,
  initialOrangeStars: 3,
} as const;

/** 装备强化消耗与上限 */
export const EQUIP_ENHANCE_COST = {
  maxLevel: 10,
  goldPerNextLevel: 4500,
  getGoldCost: (curEnhanceLv: number): number => 4500 * (curEnhanceLv + 1),
} as const;

/** 兵工坊 3 合 1 装备合成铜钱消耗 */
export const EQUIP_SYNTHESIS_COSTS = {
  green: 5000,
  blue: 14000,
  purple: 35000,
} as const;

/** 战役单次扫荡固定粮草收益 */
export const CAMPAIGN_SWEEP_FOOD_PER_RUN = 350;

/** 每日俸禄与十胜战功宝箱基础配置 */
export const DAILY_SALARY_BASE = {
  staminaBonus: 20,
  dailyChestReqWins: 10,
  dailyChestRewards: {
    ingots: 120,
    soulStones: 40,
    tigerTallies: 1,
  },
} as const;

/** 大地图名城拜访赠礼好感度配置 */
export const WORLD_GIFT_FAVOR = {
  favoriteBonus: 55,
  normalBonus: 25,
  postStationPerLv: 2,
  maxFavor: 100,
  duplicateSouls: 40,
} as const;
