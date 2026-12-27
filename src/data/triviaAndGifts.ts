export interface HeroQuestion {
  id: string;
  heroId: string;
  question: string;
  options: string[];
  answerIndex: number;
  rewardGold: number;
  rewardIngots: number;
  rewardSoulStones: number;
  rewardExpPills: number;
  rewardExp: number;
}

export type GiftType = 'blade' | 'bow' | 'book' | 'horse' | 'jewel' | 'medicine' | 'wine' | 'zither';

export interface GiftItemDef {
  id: GiftType;
  name: string;
  desc: string;
  costGold: number;
}

/**
 * 严格依据 4399《名将拜访条件汇总 (690297)》还原原版八大拜访信物
 */
export const GIFT_ITEMS: GiftItemDef[] = [
  { id: 'blade', name: '百炼名刀', desc: '关凤(+20)、魏延、严颜、凌统、丁奉最爱', costGold: 12000 },
  { id: 'book', name: '孙子兵书', desc: '诸葛亮、司马懿、贾诩、庞统、荀彧心仪', costGold: 12000 },
  { id: 'horse', name: '金鞍铁骑', desc: '张辽、孙策、庞德、文鸯、马超至宝', costGold: 12000 },
  { id: 'bow', name: '画雀宝弓', desc: '黄忠、徐晃、曹彰、张任、夏侯渊珍视', costGold: 12000 },
  { id: 'jewel', name: '翠玉银铃', desc: '貂蝉、甘宁、蔡琰、大乔、小乔、祝融钟情', costGold: 12000 },
  { id: 'medicine', name: '金疮灵药', desc: '黄盖(+20)、周泰、华佗、周仓常备', costGold: 12000 },
  { id: 'wine', name: '杜康美酒', desc: '张飞、典韦、许褚、卢植、淳于琼豪饮', costGold: 12000 },
  { id: 'zither', name: '焦尾古琴', desc: '周瑜、鲁肃、孙权、蔡琰、羊祜雅好', costGold: 12000 },
];

/** 原版名将送礼喜好映射（690297 实测好感度表） */
export const HERO_FAVORITE_GIFT: Record<string, GiftType> = {
  weiyan: 'blade',
  guanfeng: 'blade',
  yanyan: 'blade',
  xusheng: 'blade',
  yujin: 'blade',
  zhugeliang: 'book',
  pangtong: 'book',
  simayi: 'book',
  jiaxu: 'book',
  lvmeng: 'book',
  jiangwei: 'book',
  caocao: 'book',
  xunyu: 'book',
  zhangliao: 'horse',
  sunce: 'horse',
  pangde: 'horse',
  wenyang: 'horse',
  lvbu: 'horse',
  machao: 'horse',
  huangzhong: 'bow',
  xuhuang: 'bow',
  caozhang: 'bow',
  zhangren: 'bow',
  ganning: 'jewel',
  diaochan: 'jewel',
  caiyan: 'zither',
  zhouyu: 'zither',
  sunquan: 'zither',
  yanghu: 'zither',
  huanggai: 'medicine',
  zhoutai: 'medicine',
  huatuo: 'medicine',
  zhangfei: 'wine',
  dianwei: 'wine',
  xuchu: 'wine',
};

/**
 * 原版《小小军团：合战三国》主城感叹号武将真题库（提取自 4399 答题器 690717 与玩家题库）
 * 答对奖励：紫色升星魂石 + 经验丹 + 铜钱 + 元宝！
 */
export const HERO_TRIVIA_POOL: HeroQuestion[] = [
  {
    id: 'q1',
    heroId: 'haozhao',
    question: '只要有我郝伯道在，诸葛亮休想从陈仓突破！主公可知陈仓之战是他第几次出祁山攻魏？',
    options: ['第一次', '第二次', '第三次', '第四次'],
    answerIndex: 1,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q2',
    heroId: 'caopi',
    question: '昔日家父与玄德公青梅煮酒论英雄，主公可知家父如何评价淮南袁术？',
    options: ['守户之犬', '冢中枯骨', '色厉胆薄', '好谋无断'],
    answerIndex: 1,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q3',
    heroId: 'zhouyu',
    question: '群英会前夕，东吴帐下称诸葛孔明“好为大言，未必真有实学”的谋士是谁？',
    options: ['阚泽', '程秉（程德枢）', '薛综', '严畯'],
    answerIndex: 1,
    rewardGold: 18000,
    rewardIngots: 35,
    rewardSoulStones: 18,
    rewardExpPills: 10,
    rewardExp: 260,
  },
  {
    id: 'q4',
    heroId: 'lvbu',
    question: '当年徐州被围，你可知吾女原本曾许配给哪路诸侯之子以求结盟？',
    options: ['曹操', '刘备', '袁术', '公孙瓒'],
    answerIndex: 2,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q5',
    heroId: 'guanyu',
    question: '某过五关斩六将行至汜水关镇国寺时，是哪位长老暗中以戒刀示意秦琪设有埋伏？',
    options: ['普净', '于吉', '左慈', '管辂'],
    answerIndex: 0,
    rewardGold: 18000,
    rewardIngots: 35,
    rewardSoulStones: 18,
    rewardExpPills: 10,
    rewardExp: 260,
  },
  {
    id: 'q6',
    heroId: 'jiangwei',
    question: '维本天水冀县人，主公可知我是在诸葛丞相第几次北伐时归降蜀汉的？',
    options: ['第一次北伐', '第二次北伐', '第三次北伐', '第四次北伐'],
    answerIndex: 0,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q7',
    heroId: 'diaochan',
    question: '王司徒巧施连环计之时，是谁假传天子禅位诏书，将董卓从郿坞赚入京城的？',
    options: ['李儒', '李肃', '贾诩', '杨彪'],
    answerIndex: 1,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q8',
    heroId: 'pangtong',
    question: '统随玄德公进取西川，在雒城落凤坡不幸中伏，主公可知设伏射箭的蜀中名将是何人？',
    options: ['严颜', '张任', '泠苞', '吴懿'],
    answerIndex: 1,
    rewardGold: 18000,
    rewardIngots: 35,
    rewardSoulStones: 18,
    rewardExpPills: 10,
    rewardExp: 260,
  },
  {
    id: 'q9',
    heroId: 'jiaxu',
    question: '曹公当年询问立嗣之事，是谁以“袁绍因未立长子而败亡”之言助曹丕定下世子之位？',
    options: ['荀彧', '郭嘉', '贾诩', '司马懿'],
    answerIndex: 2,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q10',
    heroId: 'caiyan',
    question: '按三国宗族姻亲辈分推算，蜀汉后主刘禅应当算是魏将夏侯霸的什么亲戚？',
    options: ['从侄女婿', '表兄', '连襟', '叔岳父'],
    answerIndex: 0,
    rewardGold: 20000,
    rewardIngots: 40,
    rewardSoulStones: 20,
    rewardExpPills: 12,
    rewardExp: 280,
  },
  {
    id: 'q11',
    heroId: 'zhugeliang',
    question: '亮躬耕南阳之时，常自比于春秋战国哪两位贤臣名帅？',
    options: ['管仲、乐毅', '孙膑、吴起', '张仪、苏秦', '范蠡、文种'],
    answerIndex: 0,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
  {
    id: 'q12',
    heroId: 'caoren',
    question: '《合战三国》沙场相克之道，重甲盾兵与藤甲兵最畏惧哪类兵种攻击？',
    options: ['穿刺弓兵', '法术策士', '普通步兵', '轻甲矛兵'],
    answerIndex: 1,
    rewardGold: 16000,
    rewardIngots: 30,
    rewardSoulStones: 15,
    rewardExpPills: 8,
    rewardExp: 240,
  },
];

/** 朝廷官职晋升阶梯（随占城数与君主等级解锁，每日可领俸禄） */
export function getLordOfficialRank(lordLevel: number, conqueredCount: number): {
  title: string;
  bonusDesc: string;
  salaryGold: number;
  salaryIngots: number;
  nextHint: string;
} {
  const score = lordLevel + conqueredCount * 3;
  if (score >= 65)
    return { title: '丞相', bonusDesc: '总领百官 · 领地税收 +45%', salaryGold: 45000, salaryIngots: 60, nextHint: '位极人臣' };
  if (score >= 48)
    return { title: '大将军', bonusDesc: '节制诸军 · 领地税收 +35%', salaryGold: 32000, salaryIngots: 45, nextHint: '攻克更多名城晋升【丞相】' };
  if (score >= 34)
    return { title: '车骑将军', bonusDesc: '开府仪同 · 领地税收 +25%', salaryGold: 24000, salaryIngots: 35, nextHint: '继续扩张版图晋升【大将军】' };
  if (score >= 22)
    return { title: '州牧', bonusDesc: '牧守一方 · 领地税收 +18%', salaryGold: 18000, salaryIngots: 25, nextHint: '攻克名城晋升【车骑将军】' };
  if (score >= 15)
    return { title: '太守', bonusDesc: '执掌郡国 · 领地税收 +12%', salaryGold: 14000, salaryIngots: 20, nextHint: '占领 4 座以上城池晋升【州牧】' };
  return { title: '偏将军', bonusDesc: '初立战功 · 领地税收 +5%', salaryGold: 10000, salaryIngots: 15, nextHint: '攻占周边城池晋升【太守】' };
}
