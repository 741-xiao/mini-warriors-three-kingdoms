import type { TalismanAffixKey, TalismanRarity } from '../config/lootTable';
export type Faction = 'wei' | 'shu' | 'wu' | 'qun';
export type HeroQuality = 'green' | 'blue' | 'purple' | 'orange';

/** Visual style rolled onto a dropped equipment piece. It never changes combat stats. */
export type EquipmentAppearanceId =
  | 'bronze_han'
  | 'jade_dragon'
  | 'crimson_flame'
  | 'cloud_silver'
  | 'black_iron'
  | 'phoenix_gold';

export type PetId = 'azure_crane' | 'jade_turtle' | 'crimson_fox' | 'moon_rabbit' | 'golden_qilin' | 'shadow_wolf';

export type BaseTroopCategory =
  | 'shield'
  | 'infantry'
  | 'spear'
  | 'cavalry'
  | 'archer'
  | 'mage'
  | 'healer'
  | 'horsearcher';

export type WeaponType = 'normal' | 'pierce' | 'magic' | 'heal';
export type ArmorType = 'cloth' | 'light' | 'mail' | 'heavy';
export type TargetingAI =
  | 'frontline_hold'
  | 'lane_nearest'
  | 'flank_backline'
  | 'ranged_nearest'
  | 'heal_lowest';

export interface TroopDef {
  id: string;
  name: string;
  category: BaseTroopCategory;
  tier: 1 | 2 | 3 | 4; // 1: 基础, 2: 中阶精锐, 3: 终阶特种, 4: 武将专属兵种
  parentId?: string;
  weapon: WeaponType;
  armor: ArmorType;
  ai: TargetingAI;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  range: number;
  attackInterval: number; // seconds
  maxEngage: number; // 同时可接战近战部队数（藤甲兵孤路+1）
  traitName: string;
  traitDesc: string;
  unlockBarracksLv: number;
  reqPalaceLv?: number; // 原版兵营截图中“需宫殿升到X级”
  exclusiveHeroes?: string[]; // 专属兵种对应武将（如武钢车/投石车/阴阳师）
  upgradeCostGold: number;
}

export type SkillEffectType =
  | 'aoe_damage'
  | 'aoe_knockback'
  | 'snipe_ranged'
  | 'snipe_hero'
  | 'aoe_heal'
  | 'team_buff_atk'
  | 'team_buff_spd'
  | 'aoe_stun'
  | 'aoe_polymorph'
  | 'clone_ally'
  | 'reflect_shield'
  | 'lifesteal_slash';

export interface ActiveSkillDef {
  name: string;
  triggerType: 'attacks' | 'cooldown';
  triggerValue: number; // 普攻N次 或 每N秒
  effectType: SkillEffectType;
  radius: number;
  maxTargets: number;
  hits: number;
  basePower: number; // 伤害或治疗基数
  duration?: number;
  desc: string;
}

export interface PassiveSkillDef {
  name: string;
  unlockLv: number;
  desc: string;
  statBonus?: {
    hpPct?: number;
    atkPct?: number;
    defPct?: number;
    crit?: number;
    dodge?: number;
    spdPct?: number;
    troopAtkPct?: number;
    troopHpPct?: number;
  };
}

export interface HeroTemplate {
  id: string;
  name: string;
  courtesyName: string; // 字号（列传原版显示“字：益德”）
  battleCry: string; // 战场释放大招时的漫画台词气泡
  faction: Faction;
  quality: HeroQuality;
  category: BaseTroopCategory;
  defaultTroopId: string;
  exclusiveTroopId?: string;
  stats: {
    force: number;
    politics: number;
    intellect: number;
    charm: number;
  };
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseDodge: number;
  baseCrit: number;
  baseSpd: number; // attacks per second
  bio: string;
  obtain: string;
  cityUnlock?: string;
  spriteUrl?: string; // Extracted transparent PNG sprite if available
  appearance: {
    primaryColor: string;
    secondaryColor: string;
    helmetStyle: 'crown' | 'helmet' | 'headband' | 'scholar' | 'feather' | 'hairbun';
    weaponStyle: 'halberd' | 'blade' | 'spear' | 'sword' | 'bow' | 'fan' | 'staff' | 'shield' | 'axe';
    hasBeard?: boolean;
    isFemale?: boolean;
    mounted?: boolean;
  };
  activeSkill: ActiveSkillDef;
  passives: PassiveSkillDef[];
}

export interface EquipmentItem {
  id: string;
  slot: 'weapon' | 'helmet' | 'armor' | 'boots';
  name: string;
  quality: HeroQuality;
  star?: 1 | 2 | 3 | 4; // 原作装备 1★~4★ 星级（左立柜左上角金星）
  setId?: string; // 套装系列 ID（huben / mingguang / qinglong / wushuang）
  appearance?: EquipmentAppearanceId; // �������ɵ���ʽ��ֻӰ������֣���Ӱ����ֵ
  enhanceLv?: number; // 装备强化等级 0..10（还原“压装备”养成）
  atk?: number;
  hp?: number;
  def?: number;
  crit?: number;
  dodge?: number;
}

export interface TalismanAffix {
  key: TalismanAffixKey;
  value: number;
  text: string;
}

export interface TalismanItem {
  id: string;
  name: string;
  rarity: TalismanRarity;
  affixes: TalismanAffix[];
  equippedHeroId?: string;
}

export interface OwnedHero {
  templateId: string;
  level: number;
  exp: number;
  stars: number; // 1 ~ 5
  skillLevel?: number; // 专属技能等级 1 ~ 15
  awakened?: boolean; // 紫四星觉醒升橙将（对应 697960_1.jpg）
  troopId: string;
  troopLevel: number;
  talismanId?: string; // 装备的暗黑词条兵符 ID
  petIds?: PetId[]; // �������������������������� 2 ���
  equipment: {
    weapon?: EquipmentItem;
    helmet?: EquipmentItem;
    armor?: EquipmentItem;
    boots?: EquipmentItem;
  };
}

export interface FormationSlot {
  row: number; // 0..4 (5 rows vertically)
  col: number; // 0..6 (col 0 = 前排最靠近中线的一列，col 6 = 最后排)
  heroId: string;
}

export interface StratagemDef {
  id: string;
  name: string;
  cost: number; // 八卦点数
  radius: number;
  maxTargets: number;
  duration: number;
  cooldown: number;
  basePower: number;
  perLevelPower: number;
  targetSide: 'enemy' | 'ally';
  unlockJilueLv: number;
  color: string;
  iconGlyph: string;
  descTemplate: (lv: number) => string;
}

export type BuildingId =
  | 'palace'
  | 'barracks'
  | 'stratagemHall'
  | 'starAltar'
  | 'postStation'
  | 'baguaAltar'
  | 'drumTower'
  | 'treasury'
  | 'workshop'
  | 'house'
  | 'lumberMill'
  | 'quarry'
  | 'ironMine';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  desc: string;
  x: number; // % on city canvas
  y: number; // % on city canvas
  maxLevel: number;
  baseGold: number;
  baseWood: number;
  baseStone: number;
  baseIron: number;
  reqPalaceLv: number;
  color: string;
}

export interface WorldCity {
  id: string;
  name: string;
  province: string; // 州属
  type: 'capital' | 'famous' | 'normal'; // 都城 / 名城 / 县城
  ownerFaction: Faction | 'player';
  lordName: string;
  level: number;
  x: number; // map coordinates 0..2000
  y: number; // map coordinates 0..1400
  neighbors: string[];
  desc: string;
  recruitHeroId?: string; // 占领后可拜访招募的名将
  rewardGold: number;
  rewardWood: number;
  rewardStone: number;
  rewardIron: number;
  enemyFormation: {
    heroId: string;
    troopId: string;
    level: number;
    row: number;
    col: number;
  }[];
}

export interface BattleLogEntry {
  id: string;
  timeText: string;
  title: string;
  summary: string;
  victory: boolean;
}

export interface PlayerState {
  dailyDate: string;
  salaryClaimed: boolean;
  staminaUpdatedAt: number;
  muted?: boolean;
  lordName: string;
  lordLevel: number;
  lordExp: number;
  stamina: number;
  maxStamina: number;
  gold: number;
  wood: number;
  stone: number;
  iron: number;
  food: number; // 粮草（扩编兵团人数与技能升级核心消耗）
  forgingStones: number; // 锻造石（暗黑兵符洗练词条核心材料）
  recruitTickets: number; // 将星台招贤券
  pityCounter: number; // 抽卡保底计数（达到10必出紫/橙神将）
  squadSizeTechLv: number; // 兵团扩编科技等级 0..4（对应 10/15/20/25/30 兵）
  talismans: TalismanItem[]; // 暗黑词条兵符背包
  claimedBondIds: string[]; // 已领元宝奖励的羁绊图鉴 ID
  ingots: number; // 元宝
  soulStones: number; // 紫色升星石/魂石（升星与觉醒升橙核心材料）
  expPills: number; // 经验丹（升级武将核心道具）
  tigerTallies: number; // 黄金虎符（兑换神将将魂与紫装）
  heroSouls: Record<string, number>; // 同名武将将魂碎片
  equipmentBag: EquipmentItem[];
  buildings: Record<BuildingId, number>;
  stratagemLevels: Record<string, number>;
  equippedStratagems: string[]; // 最多携带 4 个计略进战场
  unlockedTroops: string[];
  troopLevels: Record<BaseTroopCategory, number>;
  heroes: Record<string, OwnedHero>;
  formation: FormationSlot[]; // 进攻阵型（左蓝攻右红守）
  defenseFormation: FormationSlot[]; // 城防阵型（左红攻右蓝守，复刻防御布阵）
  conqueredCityIds: string[];
  siegeCityIds: string[]; // 当前被敌军围困的城池（天下军情抽屉）
  visitedHeroes: Record<string, number>; // 名城拜访好感度 0..100
  campaignStars: Record<string, number>; // key: `${chapterId}_${diff}_${stageIdx}` -> 1|2|3
  claimedCampaignChests: string[]; // key: `${chapterId}_${diff}_${10|20|30}`
  clearedDrills: string[]; // 已通关操练战法 ID
  sevenDayClaimed: number[]; // 拜访司马徽已领天数 1..7
  claimedTaskIds: string[]; // 七日/常规任务已领 ID
  dailyBattleWins: number; // 今日胜场（活跃宝箱 完成 X/10 次 & 限时活动）
  dailyChestClaimed: boolean;
  firstGiftClaimed: boolean; // 首礼关羽领取标记
  peaceShieldUntil: number; // 免战牌到期时间戳
  battleLogs: BattleLogEntry[];
  legionName: string;
  legionBanner: Faction;
  legionTechLv: number;
  lastCollectTime: number;
  activeBattleCityId: string | null;
}

export interface BattleResult {
  victory: boolean;
  cityId: string | null;
  durationSec: number;
  starsEarned: 0 | 1 | 2 | 3;
  playerRemaining: number;
  playerTotal: number;
  enemyRemaining: number;
  enemyTotal: number;
  mvpHeroId: string;
  heroStats: Record<
    string,
    {
      heroId: string;
      name: string;
      side: 'player' | 'enemy';
      damage: number;
      heal: number;
      kills: number;
      alive: boolean;
    }
  >;
  rewards: {
    gold: number;
    wood: number;
    stone: number;
    iron: number;
    exp: number;
    soulStones?: number;
    expPills?: number;
  };
}
