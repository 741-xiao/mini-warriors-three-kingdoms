import { BuildingDef, BuildingId } from '../types/game';

/**
 * 原版《小小军团：合战三国》主城完整十三建筑群
 * 严格对齐 4399 新手进阶攻略 (696667)：
 * 升级优先级：宫殿 > 驿站 > 兵营 > 计略府 > 八卦台 > 鼓楼 > 金库 > 兵工坊 > 资源建筑
 */
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  palace: {
    id: 'palace',
    name: '宫殿',
    desc: '主城核心枢纽，决定其余所有建筑等级上限、出战武将上限与高级兵种解锁门槛。',
    x: 50,
    y: 30,
    maxLevel: 25,
    baseGold: 6000,
    baseWood: 4000,
    baseStone: 2500,
    baseIron: 1000,
    reqPalaceLv: 1,
    color: '#c0392b',
  },
  starAltar: {
    id: 'starAltar',
    name: '将星台',
    desc: '招贤拜将圣坛，可执行广交豪杰、招贤纳士、求贤若渴招募三国名将与同名将魂。',
    x: 27,
    y: 39,
    maxLevel: 20,
    baseGold: 5000,
    baseWood: 3000,
    baseStone: 2000,
    baseIron: 800,
    reqPalaceLv: 1,
    color: '#8e44ad',
  },
  barracks: {
    id: 'barracks',
    name: '兵营',
    desc: '统训八大兵系四阶精锐，操练提升各兵种等级上限与方阵小兵战力。',
    x: 73,
    y: 39,
    maxLevel: 25,
    baseGold: 5500,
    baseWood: 3500,
    baseStone: 1800,
    baseIron: 1200,
    reqPalaceLv: 1,
    color: '#2980b9',
  },
  stratagemHall: {
    id: 'stratagemHall',
    name: '计略府',
    desc: '研习七大经典战场计略（借东风、美人计、激将法、草船借箭等），解锁高阶锦囊。',
    x: 33,
    y: 58,
    maxLevel: 20,
    baseGold: 5000,
    baseWood: 2800,
    baseStone: 2200,
    baseIron: 1000,
    reqPalaceLv: 2,
    color: '#16a085',
  },
  baguaAltar: {
    id: 'baguaAltar',
    name: '八卦台',
    desc: '沟通天地奇门之数，提升战场初始八卦点数上限与每秒八卦能量恢复速率。',
    x: 20,
    y: 54,
    maxLevel: 20,
    baseGold: 4600,
    baseWood: 2600,
    baseStone: 2400,
    baseIron: 900,
    reqPalaceLv: 3,
    color: '#0e7490',
  },
  drumTower: {
    id: 'drumTower',
    name: '鼓楼',
    desc: '雷鼓震天激励三军，额外增加上阵方阵编制并提供全军基础攻防光环。',
    x: 50,
    y: 50,
    maxLevel: 20,
    baseGold: 4800,
    baseWood: 3200,
    baseStone: 2000,
    baseIron: 900,
    reqPalaceLv: 2,
    color: '#b91c1c',
  },
  postStation: {
    id: 'postStation',
    name: '驿站',
    desc: '开拓十三州驿道视野，提升军令体力上限与名城拜访名将好感度加成。',
    x: 67,
    y: 58,
    maxLevel: 20,
    baseGold: 4000,
    baseWood: 2600,
    baseStone: 1500,
    baseIron: 600,
    reqPalaceLv: 1,
    color: '#d35400',
  },
  workshop: {
    id: 'workshop',
    name: '兵工坊',
    desc: '百炼神兵宝甲、强化武将装备（压装备核心），并研发武钢车、投石车、阴阳师三大专属兵种。',
    x: 81,
    y: 54,
    maxLevel: 20,
    baseGold: 5200,
    baseWood: 3000,
    baseStone: 2200,
    baseIron: 1600,
    reqPalaceLv: 4,
    color: '#475569',
  },
  treasury: {
    id: 'treasury',
    name: '金库',
    desc: '扩充铜钱与四资安全储量上限，保护主城资源在围城掠夺中不被敌军抢夺（压级核心建筑）。',
    x: 50,
    y: 72,
    maxLevel: 20,
    baseGold: 3600,
    baseWood: 2800,
    baseStone: 2400,
    baseIron: 800,
    reqPalaceLv: 2,
    color: '#ca8a04',
  },
  house: {
    id: 'house',
    name: '民居',
    desc: '生聚教训安居乐业，持续产出大量铜钱赋税。',
    x: 16,
    y: 73,
    maxLevel: 25,
    baseGold: 2200,
    baseWood: 1800,
    baseStone: 900,
    baseIron: 300,
    reqPalaceLv: 1,
    color: '#d4ac0d',
  },
  lumberMill: {
    id: 'lumberMill',
    name: '伐木场',
    desc: '采伐陇蜀良木，持续产出木材资源。',
    x: 84,
    y: 73,
    maxLevel: 25,
    baseGold: 2200,
    baseWood: 1200,
    baseStone: 1000,
    baseIron: 300,
    reqPalaceLv: 1,
    color: '#27ae60',
  },
  quarry: {
    id: 'quarry',
    name: '采石场',
    desc: '开山采石，持续产出青石建材。',
    x: 22,
    y: 22,
    maxLevel: 25,
    baseGold: 2400,
    baseWood: 1600,
    baseStone: 800,
    baseIron: 400,
    reqPalaceLv: 1,
    color: '#7f8c8d',
  },
  ironMine: {
    id: 'ironMine',
    name: '炼铁场',
    desc: '炉火纯青冶炼精铁，持续产出铁矿，用于兵工坊锻造与高级城建。',
    x: 78,
    y: 22,
    maxLevel: 25,
    baseGold: 2800,
    baseWood: 1800,
    baseStone: 1200,
    baseIron: 400,
    reqPalaceLv: 1,
    color: '#5d6d7e',
  },
};

export const BUILDING_LIST = Object.values(BUILDINGS);

export function getBuildingUpgradeCost(id: BuildingId, currentLevel: number) {
  const b = BUILDINGS[id];
  const scale = Math.pow(1.38, Math.max(0, currentLevel - 1));
  return {
    gold: Math.round(b.baseGold * scale),
    wood: Math.round(b.baseWood * scale),
    stone: Math.round(b.baseStone * scale),
    iron: Math.round(b.baseIron * scale),
  };
}

/** 根据宫殿与鼓楼等级计算最大可上阵武将数（原版逐步成长至 25 将满编） */
export function getMaxDeploySlots(palaceLv: number, drumTowerLv = 1): number {
  return Math.min(25, 7 + palaceLv * 2 + Math.floor(drumTowerLv / 2));
}

/** 根据计略府与八卦台等级计算战场初始八卦点数 */
export function getMaxBaguaPoints(stratagemHallLv: number, baguaAltarLv = 1): number {
  return 24 + stratagemHallLv * 4 + baguaAltarLv * 3;
}

/** 根据金库等级计算受保护免掠夺库存上限 */
export function getProtectedStorageCap(treasuryLv: number): number {
  return 80000 + treasuryLv * 65000;
}
