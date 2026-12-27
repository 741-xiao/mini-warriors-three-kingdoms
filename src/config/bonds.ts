/**
 * 独立数值配置文件：羁绊图鉴线（收集特定武将组合，永久提升全军属性）
 * 可自由新增/修改组合与全军加成比例。
 */

export interface HeroBondDef {
  id: string;
  name: string;
  subtitle: string;
  heroIds: string[];
  /** 永久全军加成（百分比，如 12 表示 +12%） */
  bonuses: {
    atkPct?: number;
    hpPct?: number;
    defPct?: number;
    critPct?: number;
  };
  rewardIngotsOnUnlock: number;
}

export const HERO_BONDS: HeroBondDef[] = [
  {
    id: 'taoyuan',
    name: '桃园结义',
    subtitle: '不求同年同月同日生，但求同年同月同日死',
    heroIds: ['liubei', 'guanyu', 'zhangfei'],
    bonuses: { hpPct: 10, atkPct: 8 },
    rewardIngotsOnUnlock: 180,
  },
  {
    id: 'wuhu',
    name: '五虎上将',
    subtitle: '蜀汉锋锐，陷阵斩将无往不利',
    heroIds: ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong'],
    bonuses: { atkPct: 15, critPct: 8 },
    rewardIngotsOnUnlock: 320,
  },
  {
    id: 'wuzi',
    name: '五子良将',
    subtitle: '曹魏中流砥柱，治军严整攻守兼备',
    heroIds: ['zhangliao', 'xuhuang', 'zhanghe', 'caoren'],
    bonuses: { defPct: 14, hpPct: 12 },
    rewardIngotsOnUnlock: 280,
  },
  {
    id: 'dadu',
    name: '江东大都督',
    subtitle: '谈笑间，樯橹灰飞烟灭',
    heroIds: ['zhouyu', 'luxun', 'lvmeng', 'sunce'],
    bonuses: { atkPct: 12, critPct: 6 },
    rewardIngotsOnUnlock: 260,
  },
  {
    id: 'wolong',
    name: '卧龙奇谋',
    subtitle: '运筹帷幄之中，决胜千里之外',
    heroIds: ['zhugeliang', 'simayi', 'guojia'],
    bonuses: { atkPct: 10, defPct: 10 },
    rewardIngotsOnUnlock: 240,
  },
  {
    id: 'wushuang',
    name: '乱世无双',
    subtitle: '人中吕布，马中赤兔，绝色倾城',
    heroIds: ['lvbu', 'diaochan', 'dianwei'],
    bonuses: { atkPct: 14, critPct: 10 },
    rewardIngotsOnUnlock: 300,
  },
  {
    id: 'yisheng',
    name: '妙手回春',
    subtitle: '三军后盾，悬壶济世生生不息',
    heroIds: ['huatuo', 'simahui', 'xiaoqiao'],
    bonuses: { hpPct: 16, defPct: 8 },
    rewardIngotsOnUnlock: 220,
  },
];
