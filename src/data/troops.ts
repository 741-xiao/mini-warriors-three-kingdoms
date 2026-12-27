import { ArmorType, BaseTroopCategory, TroopDef, WeaponType } from '../types/game';

/**
 * 原版《小小军团：合战三国》武器 × 护甲克制倍率表
 * - 普通武器：克制锁甲(150%)，微克轻甲(125%)，受重甲抵御(90%)
 * - 穿刺武器：强克布甲(150%)，微克锁甲(125%)，被重甲反制(80%)
 * - 法术攻击：强克重甲(150%)，微克锁甲(125%)，对布甲/轻甲常规(100%)
 */
const COUNTER_MATRIX: Record<Exclude<WeaponType, 'heal'>, Record<ArmorType, number>> = {
  normal: { mail: 1.5, light: 1.25, heavy: 0.9, cloth: 1.0 },
  pierce: { cloth: 1.5, mail: 1.25, light: 1.0, heavy: 0.8 },
  magic: { heavy: 1.5, mail: 1.25, light: 1.0, cloth: 1.0 },
};

export function getCounterMultiplier(weapon: WeaponType, armor: ArmorType): number {
  if (weapon === 'heal') return 1.0;
  return COUNTER_MATRIX[weapon]?.[armor] ?? 1.0;
}

export const CATEGORY_LABELS: Record<BaseTroopCategory, { short: string; name: string; color: string }> = {
  shield: { short: '盾', name: '盾兵', color: '#4a77b5' },
  infantry: { short: '步', name: '步兵', color: '#b5563c' },
  spear: { short: '枪', name: '矛兵', color: '#c48a2b' },
  cavalry: { short: '骑', name: '骑兵', color: '#8f3b76' },
  archer: { short: '弓', name: '弓兵', color: '#4d8c46' },
  mage: { short: '策', name: '策士', color: '#5c4eb5' },
  healer: { short: '医', name: '医官', color: '#2b9e84' },
  horsearcher: { short: '弓骑', name: '弓骑兵', color: '#a66d2e' },
};

type TroopTuple = [
  id: string,
  name: string,
  category: BaseTroopCategory,
  tier: TroopDef['tier'],
  parentId: string | undefined,
  weapon: WeaponType,
  armor: ArmorType,
  ai: TroopDef['ai'],
  stats: [hp: number, atk: number, def: number, speed: number, range: number, attackInterval: number, maxEngage: number],
  traitName: string,
  traitDesc: string,
  unlockBarracksLv: number,
  upgradeCostGold: number,
  reqPalaceLv?: number,
  exclusiveHeroes?: string[],
];

function buildTroop(row: TroopTuple): TroopDef {
  const [
    id, name, category, tier, parentId, weapon, armor, ai,
    [hp, atk, def, speed, range, attackInterval, maxEngage],
    traitName, traitDesc, unlockBarracksLv, upgradeCostGold, reqPalaceLv, exclusiveHeroes,
  ] = row;
  return {
    id,
    name,
    category,
    tier,
    ...(parentId !== undefined ? { parentId } : {}),
    weapon,
    armor,
    ai,
    hp,
    atk,
    def,
    speed,
    range,
    attackInterval,
    maxEngage,
    traitName,
    traitDesc,
    unlockBarracksLv,
    ...(reqPalaceLv !== undefined ? { reqPalaceLv } : {}),
    ...(exclusiveHeroes !== undefined ? { exclusiveHeroes } : {}),
    upgradeCostGold,
  };
}

/**
 * 全部 35 种原版兵种（8 基础兵种 × 4 形态 + 3 武将专属 T4 兵种）
 */
const RAW_TROOPS: TroopTuple[] = [
  ["shield_base", "盾兵", "shield", 1, undefined, "normal", "heavy", "frontline_hold", [620,34,46,44,24,1.25,2], "重盾护体", "重甲前排，抵挡物理与远程穿刺攻击，最多同时接战2支敌军。", 1, 0],
  ["shield_big", "大盾兵", "shield", 2, "shield_base", "normal", "heavy", "frontline_hold", [940,46,68,42,24,1.25,2], "铁壁防御", "受到普通与穿刺攻击伤害额外降低15%。", 3, 12000],
  ["shield_baier", "白毦军", "shield", 3, "shield_big", "normal", "heavy", "frontline_hold", [1280,58,88,44,24,1.2,2], "白毦护主", "每存活1名士兵提升所属武将3%基础防御，搭配医官续航极强。", 6, 45000],
  ["shield_tengjia", "藤甲兵", "shield", 3, "shield_big", "normal", "heavy", "frontline_hold", [1380,55,94,42,24,1.25,3], "独守一路", "开场若所在横排无其他友方近战，可同时接战3支敌军并减免20%物理伤害。", 6, 45000],
  ["infantry_base", "步兵", "infantry", 1, undefined, "normal", "light", "lane_nearest", [460,52,30,52,24,1.05,2], "攻守兼备", "均衡的近战主力，擅长对抗骑兵与轻甲部队。", 1, 0],
  ["infantry_heavy", "车下虎士", "infantry", 2, "infantry_base", "normal", "light", "lane_nearest", [710,74,46,52,24,1,2], "精锐战阵", "全面强化步兵的生命与攻击力。", 3, 12000, 3],
  ["infantry_huwei", "虎卫军", "infantry", 3, "infantry_heavy", "normal", "heavy", "frontline_hold", [1120,88,76,50,24,1,2], "死战震慑", "士兵阵亡时降低击杀者25%攻击力，持续15秒，极度克制高爆发突进。", 5, 36000, 6],
  ["infantry_xianzhen", "陷阵营", "infantry", 3, "infantry_heavy", "pierce", "light", "flank_backline", [940,108,54,68,25,0.92,2], "陷阵冲杀", "穿刺武器克制布甲；高速切入，首次攻击附加自身12%最大生命额外伤害。", 7, 48000, 10],
  ["spear_base", "矛兵", "spear", 1, undefined, "normal", "light", "lane_nearest", [430,58,26,52,30,1.05,2], "长矛拒马", "攻击距离较长，强力克制骑兵与锁甲单位。", 1, 0],
  ["spear_heavy", "重甲矛兵", "spear", 2, "spear_base", "normal", "light", "lane_nearest", [660,82,42,52,30,1,2], "枪林如铁", "强化长矛突刺威力，有效拦截敌方冲锋。", 3, 12000],
  ["spear_daji", "大戟士", "spear", 3, "spear_heavy", "pierce", "heavy", "lane_nearest", [980,105,72,50,32,0.96,2], "戟阵狂暴", "重甲穿刺特种兵；每存活1名士兵提升所属武将1点暴击值。", 6, 45000],
  ["spear_tuchen", "突陈兵", "spear", 3, "spear_heavy", "normal", "mail", "frontline_hold", [920,112,58,54,30,0.94,2], "破甲攻坚", "坚守本排，开场前30秒攻击无视目标防御并获得额外暴击加成。", 6, 45000],
  ["cavalry_base", "骑兵", "cavalry", 1, undefined, "pierce", "mail", "flank_backline", [420,62,26,96,26,0.95,2], "疾驰突击", "移速极快，擅长绕开前排直切敌方策士、弓兵与医官。", 1, 0],
  ["cavalry_heavy", "精锐骑兵", "cavalry", 2, "cavalry_base", "pierce", "mail", "flank_backline", [650,88,42,98,26,0.92,2], "铁骑冲锋", "冲锋穿透敌方脆皮后排，造成高额穿刺爆发。", 3, 12000, 3],
  ["cavalry_hubao", "虎豹骑", "cavalry", 3, "cavalry_heavy", "pierce", "mail", "flank_backline", [890,124,54,108,27,0.85,2], "虎豹奇袭", "天下骁骑！高暴击高攻速，首击冲锋附带眩晕与高额穿刺杀伤。", 6, 45000],
  ["cavalry_xiliang", "西凉铁骑", "cavalry", 3, "cavalry_heavy", "normal", "heavy", "flank_backline", [1080,106,76,102,26,0.92,2], "西凉铁壁", "重甲骑兵；开场前20秒移速+50%且减免30%所受一切伤害。", 6, 45000],
  ["archer_base", "弓兵", "archer", 1, undefined, "pierce", "cloth", "ranged_nearest", [260,64,14,44,215,1.05,1], "远程箭雨", "远程穿刺输出，持续压制敌方轻甲与布甲部队。", 1, 0],
  ["archer_liannu", "连弩士", "archer", 2, "archer_base", "pierce", "cloth", "ranged_nearest", [390,86,22,44,225,0.85,1], "诸葛连弩", "极高射速，高频倾泻箭矢压制敌方阵线。", 3, 12000],
  ["archer_wudang", "无当飞军", "archer", 3, "archer_liannu", "pierce", "cloth", "ranged_nearest", [520,118,30,48,245,0.82,1], "百战飞军", "每击杀1名敌兵叠加4%攻击力（最高+40%），越战越勇。", 6, 45000],
  ["archer_xiandeng", "先登死士", "archer", 3, "archer_liannu", "pierce", "light", "ranged_nearest", [660,112,46,46,210,0.9,2], "死士重弩", "轻甲重弩手，具备较高生存力且攻击附带破防减益。", 6, 45000],
  ["mage_base", "谋士", "mage", 1, undefined, "magic", "cloth", "ranged_nearest", [250,72,15,42,205,1.2,1], "法术破甲", "法术攻击强克重甲（盾兵、西凉铁骑、虎卫军受到150%伤害）。", 1, 0],
  ["mage_junshi", "军师", "mage", 2, "mage_base", "magic", "cloth", "ranged_nearest", [380,98,22,42,215,1.15,1], "断粮禁疗", "攻击命中后降低目标受到的治疗效果50%，持续5秒。", 3, 12000],
  ["mage_yaoshu", "妖术师", "mage", 3, "mage_junshi", "magic", "cloth", "ranged_nearest", [510,126,28,44,225,1.1,1], "杀敌倍之", "每击杀1名敌军士兵提升所属武将技能伤害3%（最高+30%）。", 6, 45000],
  ["mage_moulue", "谋略家", "mage", 3, "mage_junshi", "magic", "cloth", "ranged_nearest", [520,122,30,44,230,1.08,1], "乘虚而入", "对处于负面状态的敌军造成额外20%法术伤害。", 6, 45000],
  ["healer_base", "医官", "healer", 1, undefined, "heal", "cloth", "heal_lowest", [290,62,16,44,210,1.25,1], "悬壶济世", "持续为受损最重的友方单位恢复生命值。", 1, 0],
  ["healer_yuyi", "御医", "healer", 2, "healer_base", "heal", "cloth", "heal_lowest", [440,94,24,44,220,1.15,1], "妙手圣医", "治疗效果额外提升15%，最大化稳固前排血线。", 3, 12000],
  ["healer_xianshu", "仙术士", "healer", 3, "healer_yuyi", "heal", "cloth", "heal_lowest", [580,118,32,46,230,1.1,1], "仙法加持", "为治疗对象附加额外攻击力加成，持续10秒。", 6, 45000],
  ["healer_fangshu", "方术士", "healer", 3, "healer_yuyi", "heal", "cloth", "heal_lowest", [600,112,34,46,230,1.12,1], "玄门护佑", "使受治疗友军在5秒内减少30%所受武将技能伤害。", 6, 45000],
  ["horsearcher_base", "弓骑兵", "horsearcher", 1, undefined, "pierce", "mail", "ranged_nearest", [340,58,22,88,175,1,1], "游骑齐射", "兼具骑兵高机动性与远程穿刺射击。", 1, 0],
  ["horsearcher_lieshe", "猎射官", "horsearcher", 2, "horsearcher_base", "pierce", "mail", "ranged_nearest", [520,84,34,92,185,0.92,1], "精准猎杀", "射程与暴击提升，对布甲远程极具威胁。", 3, 12000],
  ["horsearcher_xiongnu", "匈奴游骑", "horsearcher", 3, "horsearcher_lieshe", "pierce", "mail", "flank_backline", [710,114,44,102,175,0.85,1], "胡骑奔袭", "高速侧翼包抄射杀敌方后排脆皮单位。", 6, 45000],
  ["horsearcher_baima", "白马义从", "horsearcher", 3, "horsearcher_lieshe", "pierce", "mail", "ranged_nearest", [740,118,48,100,205,0.84,1], "义从连射", "公孙瓒精锐骑射，射程远、移速快、输出稳定。", 6, 45000, 10],
  ["shield_wugang", "武钢车", "shield", 4, "shield_baier", "normal", "heavy", "frontline_hold", [1680,72,112,40,26,1.2,3], "武钢铁壁", "魏延/于禁/郭淮专属兵种：近战阻敌数+1，全场免疫变形/击飞/眩晕，减免15%所受伤害。", 6, 68000, 8, ["weiyan","yujin","guohuai"]],
  ["archer_toushi", "投石车", "archer", 4, "archer_wudang", "normal", "heavy", "ranged_nearest", [780,156,52,36,265,1.55,1], "轰天巨石", "黄月英/陆抗/诸葛恪专属兵种：超远溅射重击并附带短暂震慑，免疫控制。", 6, 68000, 8, ["huangyueying","lukang","zhugeke"]],
  ["healer_yinyang", "阴阳师", "healer", 4, "healer_xianshu", "heal", "cloth", "heal_lowest", [690,138,38,48,235,1.05,1], "阴阳祝祷", "甄宓/蔡琰/华佗/司马徽专属兵种：治疗友军同时提升其攻击力并净化负面状态。", 6, 68000, 8, ["zhenmi","caiyan","huatuo","simahui"]],
];

export const TROOPS: Record<string, TroopDef> = Object.fromEntries(
  RAW_TROOPS.map((row) => [row[0], buildTroop(row)])
);

export const TROOP_LIST: TroopDef[] = Object.values(TROOPS);

export function getTroopsByCategory(cat: BaseTroopCategory): TroopDef[] {
  return TROOP_LIST.filter((t) => t.category === cat);
}

/**
 * 计算当前方阵（Squad）内的小兵人数：
 * 严格遵循“1 名武将 + 15~25 名小兵”双层方阵编制（随武将等级、星级与兵营等级从 15 成长至 25 人）
 */
export function getSquadSoldierCount(heroLevel: number, stars: number, troopLevel: number): number {
  const base = 15 + Math.floor((heroLevel - 1) * 0.35) + (stars - 1) * 1.5 + Math.floor((troopLevel - 1) * 0.45);
  return Math.max(15, Math.min(25, Math.floor(base)));
}
