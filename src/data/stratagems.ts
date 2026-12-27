import { StratagemDef } from '../types/game';

/**
 * 原版《小小军团：合战三国》计略府七大经典计略
 * 数值与描述严格对齐原版实机截图 (jilue_2.jpg) 与 4399 计略全表 (692903.html)
 */
export const STRATAGEMS: StratagemDef[] = [
  {
    id: 'jiedongfeng',
    name: '借东风',
    cost: 8,
    radius: 150,
    maxTargets: 30,
    duration: 6,
    cooldown: 12,
    basePower: 130,
    perLevelPower: 25,
    targetSide: 'enemy',
    unlockJilueLv: 1,
    color: '#4e6ef2',
    iconGlyph: '风',
    descTemplate: (lv) =>
      `对150范围内最多30个敌方目标每秒造成${(130 + (lv - 1) * 25).toFixed(1)}点伤害，持续6秒，冷却时间12秒。`,
  },
  {
    id: 'meirenji',
    name: '美人计',
    cost: 12,
    radius: 180,
    maxTargets: 25,
    duration: 5.0,
    cooldown: 23,
    basePower: 5.0,
    perLevelPower: 0.3,
    targetSide: 'enemy',
    unlockJilueLv: 1,
    color: '#e04899',
    iconGlyph: '魅',
    descTemplate: (lv) =>
      `魅惑180范围内的所有敌方英雄${(5.0 + (lv - 1) * 0.3).toFixed(1)}秒，魅惑过程中英雄无法行动与释放技能，冷却时间23秒。`,
  },
  {
    id: 'jijiangfa',
    name: '激将法',
    cost: 10,
    radius: 200,
    maxTargets: 25,
    duration: 8,
    cooldown: 12,
    basePower: 28,
    perLevelPower: 4,
    targetSide: 'ally',
    unlockJilueLv: 1,
    color: '#e67e22',
    iconGlyph: '激',
    descTemplate: (lv) =>
      `提升200范围内所有友方英雄的攻速${28 + (lv - 1) * 4}%，持续8秒，冷却时间12秒。`,
  },
  {
    id: 'huatuoshenfang',
    name: '华佗神方',
    cost: 10,
    radius: 180,
    maxTargets: 30,
    duration: 6,
    cooldown: 15,
    basePower: 140,
    perLevelPower: 30,
    targetSide: 'ally',
    unlockJilueLv: 2,
    color: '#27ae60',
    iconGlyph: '愈',
    descTemplate: (lv) =>
      `对180范围内最多30个友方目标每秒恢复${(140 + (lv - 1) * 30).toFixed(0)}点生命值，持续6秒，冷却时间15秒。`,
  },
  {
    id: 'huanbingzhiji',
    name: '缓兵之计',
    cost: 10,
    radius: 180,
    maxTargets: 40,
    duration: 5.0,
    cooldown: 16,
    basePower: 5.0,
    perLevelPower: 0.4,
    targetSide: 'enemy',
    unlockJilueLv: 2,
    color: '#7f8c8d',
    iconGlyph: '缓',
    descTemplate: (lv) =>
      `使180范围内的所有敌方英雄和士兵无法移动${(5.0 + (lv - 1) * 0.4).toFixed(1)}秒，冷却时间16秒。`,
  },
  {
    id: 'jiangjijiuji',
    name: '将计就计',
    cost: 10,
    radius: 180,
    maxTargets: 30,
    duration: 8,
    cooldown: 18,
    basePower: 50,
    perLevelPower: 8,
    targetSide: 'ally',
    unlockJilueLv: 3,
    color: '#9b59b6',
    iconGlyph: '反',
    descTemplate: (lv) =>
      `使180范围内最多30个友方目标将受到的敌方武将技能伤害的${50 + (lv - 1) * 8}%反弹给释放者，持续8秒，冷却时间18秒。`,
  },
  {
    id: 'caochuanjiejian',
    name: '草船借箭',
    cost: 10,
    radius: 150,
    maxTargets: 40,
    duration: 7,
    cooldown: 16,
    basePower: 7.0,
    perLevelPower: 0.5,
    targetSide: 'ally',
    unlockJilueLv: 4,
    color: '#2980b9',
    iconGlyph: '箭',
    descTemplate: (lv) =>
      `使150范围内的所有友方目标在${(7.0 + (lv - 1) * 0.5).toFixed(1)}秒内免疫敌方远程部队的普通攻击，冷却时间16秒。`,
  },
];

export const STRATAGEM_MAP: Record<string, StratagemDef> = Object.fromEntries(
  STRATAGEMS.map((s) => [s.id, s])
);
