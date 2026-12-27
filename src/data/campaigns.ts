import { EnemyUnitSpec } from '../engine/battleEngine';
import { FormationSlot, PlayerState } from '../types/game';

export type CampaignDifficulty = 'normal' | 'elite' | 'hard';

export interface CampaignStageDef {
  idx: number; // 1..10
  name: string;
  eraText: string; // 如“光和七年四月”
  bossHeroId: string;
  x: number; // 0..100 (% on sub-map)
  y: number; // 0..100 (% on sub-map)
  staminaCost: number;
  basePower: number;
  rewardGold: number;
  rewardWood: number;
  rewardIron: number;
  rewardSoulStones: number;
  enemies: EnemyUnitSpec[];
}

export interface CampaignChapterDef {
  id: string;
  title: string;
  subtitle: string;
  unlockLordLv: number;
  bannerTheme: { bg1: string; bg2: string; accent: string; bossHeroId: string };
  stages: CampaignStageDef[];
}

type EnemyTuple = [heroId: string, troopId: string, level: number, row: number, col: number];
type SlotTuple = [heroId: string, row: number, col: number];
type StageTuple = [
  idx: number,
  name: string,
  eraText: string,
  bossHeroId: string,
  pos: [x: number, y: number],
  staminaCost: number,
  basePower: number,
  rewards: [gold: number, wood: number, iron: number, soulStones: number],
  enemies: EnemyTuple[],
];

const toEnemies = (rows: EnemyTuple[]): EnemyUnitSpec[] =>
  rows.map(([heroId, troopId, level, row, col]) => ({ heroId, troopId, level, row, col }));

const buildStage = ([idx, name, eraText, bossHeroId, [x, y], staminaCost, basePower, [rewardGold, rewardWood, rewardIron, rewardSoulStones], enemies]: StageTuple): CampaignStageDef => ({
  idx, name, eraText, bossHeroId, x, y, staminaCost, basePower, rewardGold, rewardWood, rewardIron, rewardSoulStones,
  enemies: toEnemies(enemies),
});

/**
 * 1:1 复刻原版四大史诗战役篇章
 * 讨伐黄巾 · 讨伐董卓 · 官渡之战 · 赤壁之战（每章 10 个战旗关卡 × 3 档难度 = 120 关！）
 */
export const CAMPAIGN_CHAPTERS: CampaignChapterDef[] = [
  {
    id: "huangjin", title: "讨伐黄巾", subtitle: "苍天已死，黄天当立！率领官军义勇平定颍川、长社、广宗黄巾主力。", unlockLordLv: 1,
    bannerTheme: {"bg1":"#854d0e","bg2":"#422006","accent":"#facc15","bossHeroId":"zhangjiao"},
    stages: ([
  [1, "长社之战", "光和七年四月", "zhangjiao", [24,30], 10, 6800, [22000,16000,8000,8], [["leibo","infantry_base",6,1,0],["buzhi","shield_base",6,2,0],["guosi","spear_base",6,3,0],["zhangjiao","mage_base",7,2,2],["lisu","archer_base",6,1,2]]],
  [2, "颍川破围", "光和七年五月", "leibo", [16,46], 10, 7600, [24000,17000,8500,8], [["leibo","infantry_heavy",7,1,0],["guosi","spear_heavy",7,3,0],["jinxuan","cavalry_base",7,0,1],["jinxuan","cavalry_base",7,4,1],["chengong","mage_base",7,2,2]]],
  [3, "汝南追击", "光和七年六月", "jinxuan", [25,63], 12, 8400, [26000,18000,9000,10], [["buzhi","shield_big",8,2,0],["jinxuan","cavalry_heavy",8,1,1],["guosi","spear_heavy",8,3,1],["lisu","archer_liannu",8,1,2],["miheng","healer_base",8,3,2]]],
  [4, "南阳血战", "光和七年七月", "yanliang", [38,63], 12, 9200, [28000,20000,10000,10], [["yanliang","spear_heavy",9,1,0],["wenchou","cavalry_heavy",9,3,0],["buzhi","shield_big",8,2,0],["zhangren","archer_liannu",8,2,2],["chengong","mage_junshi",8,1,2],["miheng","healer_yuyi",8,3,2]]],
  [5, "博陵截粮", "光和七年八月", "gaoshun", [45,42], 12, 10200, [30000,22000,11000,12], [["gaoshun","infantry_xianzhen",9,2,0],["guohuai","shield_big",9,1,0],["guosi","spear_heavy",9,3,0],["zhangren","archer_liannu",9,1,2],["lisu","archer_liannu",9,3,2],["zhangjiao","mage_junshi",9,2,3]]],
  [6, "下曲阳之围", "光和七年九月", "zhangjiao", [50,24], 14, 11200, [33000,24000,12000,12], [["caoren","shield_big",10,1,0],["dongzhuo","shield_big",10,3,0],["huaxiong","cavalry_heavy",10,0,1],["wenchou","cavalry_heavy",10,4,1],["zhangjiao","mage_junshi",10,2,2],["huatuo","healer_yuyi",9,2,3]]],
  [7, "广宗攻防", "光和七年十月", "zuoci", [70,26], 14, 12400, [36000,26000,13500,14], [["menghuo","shield_tengjia",10,2,0],["yanliang","spear_daji",10,1,1],["gaoshun","infantry_xianzhen",10,3,1],["zuoci","mage_yaoshu",11,1,2],["zhangjiao","mage_yaoshu",11,3,2],["zhurong","horsearcher_lieshe",10,0,2]]],
  [8, "仓亭突袭", "光和七年十月", "huaxiong", [56,74], 14, 13500, [39000,28000,15000,15], [["huaxiong","cavalry_hubao",11,0,0],["wenchou","cavalry_hubao",11,4,0],["dongzhuo","shield_baier",11,2,0],["jiaxu","mage_junshi",11,1,2],["chengong","mage_junshi",11,3,2],["huatuo","healer_yuyi",11,2,3]]],
  [9, "宛城攻坚", "光和七年十一月", "zhangren", [69,65], 16, 14800, [42000,30000,16500,16], [["dongzhuo","shield_baier",12,1,0],["menghuo","shield_tengjia",12,3,0],["gaoshun","infantry_xianzhen",12,2,0],["zhangren","archer_wudang",12,1,2],["yanyan","archer_xiandeng",12,3,2],["zhangjiao","mage_yaoshu",12,2,2],["huatuo","healer_xianshu",12,2,3]]],
  [10, "决战天公张角", "光和七年冬", "zhangjiao", [76,47], 20, 16800, [55000,40000,22000,25], [["dongzhuo","shield_baier",13,1,0],["menghuo","shield_tengjia",13,3,0],["lvbu","cavalry_hubao",13,0,1],["huaxiong","cavalry_xiliang",12,4,1],["zhangjiao","mage_yaoshu",14,2,2],["zuoci","mage_yaoshu",13,1,2],["jiaxu","mage_moulue",13,3,2],["huatuo","healer_xianshu",13,2,3]]],
    ] as StageTuple[]).map(buildStage),
  },
  {
    id: "dongzhuo", title: "讨伐董卓", subtitle: "十八路诸侯会盟酸枣，温酒斩华雄、三英战吕布，挥师西进虎牢洛阳！", unlockLordLv: 5,
    bannerTheme: {"bg1":"#581c87","bg2":"#2e1065","accent":"#e879f9","bossHeroId":"dongzhuo"},
    stages: ([
  [1, "酸枣会盟", "初平元年1月", "guosi", [18,55], 15, 12000, [36000,25000,14000,14], [["dongzhuo","shield_baier",10,1,0],["gaoshun","infantry_xianzhen",10,3,0],["lvbu","cavalry_hubao",11,2,0],["huaxiong","cavalry_xiliang",10,0,1],["pangde","cavalry_xiliang",10,4,1],["jiaxu","mage_yaoshu",10,1,2],["diaochan","infantry_huwei",10,3,2],["chengong","mage_junshi",10,2,3]]],
  [2, "汜水前哨", "初平元年2月", "lisu", [26,36], 15, 13600, [40000,28000,16000,16], [["dongzhuo","shield_baier",11,1,0],["gaoshun","infantry_xianzhen",11,3,0],["lvbu","cavalry_hubao",12,2,0],["huaxiong","cavalry_xiliang",11,0,1],["pangde","cavalry_xiliang",11,4,1],["jiaxu","mage_yaoshu",11,1,2],["diaochan","infantry_huwei",11,3,2],["chengong","mage_junshi",11,2,3]]],
  [3, "温酒斩华雄", "初平元年3月", "huaxiong", [35,58], 15, 15200, [44000,31000,18000,18], [["dongzhuo","shield_baier",12,1,0],["gaoshun","infantry_xianzhen",12,3,0],["lvbu","cavalry_hubao",13,2,0],["huaxiong","cavalry_xiliang",12,0,1],["pangde","cavalry_xiliang",12,4,1],["jiaxu","mage_yaoshu",12,1,2],["diaochan","infantry_huwei",12,3,2],["chengong","mage_junshi",12,2,3]]],
  [4, "荥阳伏击", "初平元年4月", "xuhuang", [44,34], 15, 16800, [48000,34000,20000,20], [["dongzhuo","shield_baier",13,1,0],["gaoshun","infantry_xianzhen",13,3,0],["lvbu","cavalry_hubao",14,2,0],["huaxiong","cavalry_xiliang",13,0,1],["pangde","cavalry_xiliang",13,4,1],["jiaxu","mage_yaoshu",13,1,2],["diaochan","infantry_huwei",13,3,2],["chengong","mage_junshi",13,2,3]]],
  [5, "虎牢战吕布", "初平元年5月", "lvbu", [52,52], 15, 18400, [52000,37000,22000,22], [["dongzhuo","shield_baier",14,1,0],["gaoshun","infantry_xianzhen",14,3,0],["lvbu","cavalry_hubao",15,2,0],["huaxiong","cavalry_xiliang",14,0,1],["pangde","cavalry_xiliang",14,4,1],["jiaxu","mage_yaoshu",14,1,2],["diaochan","infantry_huwei",14,3,2],["chengong","mage_junshi",14,2,3]]],
  [6, "火烧洛阳", "初平元年6月", "jiaxu", [61,30], 15, 20000, [56000,40000,24000,24], [["dongzhuo","shield_baier",15,1,0],["gaoshun","infantry_xianzhen",15,3,0],["lvbu","cavalry_hubao",16,2,0],["huaxiong","cavalry_xiliang",15,0,1],["pangde","cavalry_xiliang",15,4,1],["jiaxu","mage_yaoshu",15,1,2],["diaochan","infantry_huwei",15,3,2],["chengong","mage_junshi",15,2,3]]],
  [7, "函谷雄关", "初平元年7月", "pangde", [68,62], 15, 21600, [60000,43000,26000,26], [["dongzhuo","shield_baier",16,1,0],["gaoshun","infantry_xianzhen",16,3,0],["lvbu","cavalry_hubao",17,2,0],["huaxiong","cavalry_xiliang",16,0,1],["pangde","cavalry_xiliang",16,4,1],["jiaxu","mage_yaoshu",16,1,2],["diaochan","infantry_huwei",16,3,2],["chengong","mage_junshi",16,2,3]]],
  [8, "郿坞奇袭", "初平元年8月", "gaoshun", [76,40], 15, 23200, [64000,46000,28000,28], [["dongzhuo","shield_baier",17,1,0],["gaoshun","infantry_xianzhen",17,3,0],["lvbu","cavalry_hubao",18,2,0],["huaxiong","cavalry_xiliang",17,0,1],["pangde","cavalry_xiliang",17,4,1],["jiaxu","mage_yaoshu",17,1,2],["diaochan","infantry_huwei",17,3,2],["chengong","mage_junshi",17,2,3]]],
  [9, "长安巷战", "初平元年9月", "diaochan", [83,66], 15, 24800, [68000,49000,30000,30], [["dongzhuo","shield_baier",18,1,0],["gaoshun","infantry_xianzhen",18,3,0],["lvbu","cavalry_hubao",19,2,0],["huaxiong","cavalry_xiliang",18,0,1],["pangde","cavalry_xiliang",18,4,1],["jiaxu","mage_yaoshu",18,1,2],["diaochan","infantry_huwei",18,3,2],["chengong","mage_junshi",18,2,3]]],
  [10, "诛灭国贼董卓", "初平元年10月", "dongzhuo", [86,32], 15, 26400, [72000,52000,32000,32], [["dongzhuo","shield_baier",19,1,0],["gaoshun","infantry_xianzhen",19,3,0],["lvbu","cavalry_hubao",20,2,0],["huaxiong","cavalry_xiliang",19,0,1],["pangde","cavalry_xiliang",19,4,1],["jiaxu","mage_yaoshu",19,1,2],["diaochan","infantry_huwei",19,3,2],["chengong","mage_junshi",19,2,3]]],
    ] as StageTuple[]).map(buildStage),
  },
  {
    id: "guandu", title: "官渡之战", subtitle: "袁曹争霸河北中原，白马斩颜良、延津诛文丑、奇袭乌巢焚尽袁军粮草！", unlockLordLv: 8,
    bannerTheme: {"bg1":"#1e3a8a","bg2":"#172554","accent":"#60a5fa","bossHeroId":"caocao"},
    stages: ([
  [1, "黎阳渡口", "建安五年1月", "yanliang", [18,34], 18, 16000, [48000,32000,18000,18], [["caoren","shield_baier",13,1,0],["xuchu","shield_tengjia",13,3,0],["dianwei","infantry_huwei",13,2,0],["zhangliao","cavalry_hubao",14,0,1],["xiahoudun","cavalry_hubao",13,4,1],["zhanghe","spear_daji",13,2,1],["guojia","mage_moulue",14,1,2],["xunyu","healer_xianshu",13,3,2],["caocao","cavalry_hubao",14,2,2]]],
  [2, "白马斩颜良", "建安五年2月", "yanliang", [28,56], 18, 18000, [53000,35500,20500,20], [["caoren","shield_baier",14,1,0],["xuchu","shield_tengjia",14,3,0],["dianwei","infantry_huwei",14,2,0],["zhangliao","cavalry_hubao",15,0,1],["xiahoudun","cavalry_hubao",14,4,1],["zhanghe","spear_daji",14,2,1],["guojia","mage_moulue",15,1,2],["xunyu","healer_xianshu",14,3,2],["caocao","cavalry_hubao",15,2,2]]],
  [3, "延津诛文丑", "建安五年3月", "wenchou", [36,30], 18, 20000, [58000,39000,23000,22], [["caoren","shield_baier",15,1,0],["xuchu","shield_tengjia",15,3,0],["dianwei","infantry_huwei",15,2,0],["zhangliao","cavalry_hubao",16,0,1],["xiahoudun","cavalry_hubao",15,4,1],["zhanghe","spear_daji",15,2,1],["guojia","mage_moulue",16,1,2],["xunyu","healer_xianshu",15,3,2],["caocao","cavalry_hubao",16,2,2]]],
  [4, "阳武列阵", "建安五年4月", "zhanghe", [45,62], 18, 22000, [63000,42500,25500,24], [["caoren","shield_baier",16,1,0],["xuchu","shield_tengjia",16,3,0],["dianwei","infantry_huwei",16,2,0],["zhangliao","cavalry_hubao",17,0,1],["xiahoudun","cavalry_hubao",16,4,1],["zhanghe","spear_daji",16,2,1],["guojia","mage_moulue",17,1,2],["xunyu","healer_xianshu",16,3,2],["caocao","cavalry_hubao",17,2,2]]],
  [5, "土山攻防", "建安五年5月", "xuhuang", [53,40], 18, 24000, [68000,46000,28000,26], [["caoren","shield_baier",17,1,0],["xuchu","shield_tengjia",17,3,0],["dianwei","infantry_huwei",17,2,0],["zhangliao","cavalry_hubao",18,0,1],["xiahoudun","cavalry_hubao",17,4,1],["zhanghe","spear_daji",17,2,1],["guojia","mage_moulue",18,1,2],["xunyu","healer_xianshu",17,3,2],["caocao","cavalry_hubao",18,2,2]]],
  [6, "审配连弩", "建安五年6月", "caoren", [60,68], 18, 26000, [73000,49500,30500,28], [["caoren","shield_baier",18,1,0],["xuchu","shield_tengjia",18,3,0],["dianwei","infantry_huwei",18,2,0],["zhangliao","cavalry_hubao",19,0,1],["xiahoudun","cavalry_hubao",18,4,1],["zhanghe","spear_daji",18,2,1],["guojia","mage_moulue",19,1,2],["xunyu","healer_xianshu",18,3,2],["caocao","cavalry_hubao",19,2,2]]],
  [7, "许攸夜奔", "建安五年7月", "guojia", [68,32], 18, 28000, [78000,53000,33000,30], [["caoren","shield_baier",19,1,0],["xuchu","shield_tengjia",19,3,0],["dianwei","infantry_huwei",19,2,0],["zhangliao","cavalry_hubao",20,0,1],["xiahoudun","cavalry_hubao",19,4,1],["zhanghe","spear_daji",19,2,1],["guojia","mage_moulue",20,1,2],["xunyu","healer_xianshu",19,3,2],["caocao","cavalry_hubao",20,2,2]]],
  [8, "奇袭乌巢", "建安五年8月", "xuchu", [75,54], 18, 30000, [83000,56500,35500,32], [["caoren","shield_baier",20,1,0],["xuchu","shield_tengjia",20,3,0],["dianwei","infantry_huwei",20,2,0],["zhangliao","cavalry_hubao",21,0,1],["xiahoudun","cavalry_hubao",20,4,1],["zhanghe","spear_daji",20,2,1],["guojia","mage_moulue",21,1,2],["xunyu","healer_xianshu",20,3,2],["caocao","cavalry_hubao",21,2,2]]],
  [9, "大戟破营", "建安五年9月", "dianwei", [82,30], 18, 32000, [88000,60000,38000,34], [["caoren","shield_baier",21,1,0],["xuchu","shield_tengjia",21,3,0],["dianwei","infantry_huwei",21,2,0],["zhangliao","cavalry_hubao",22,0,1],["xiahoudun","cavalry_hubao",21,4,1],["zhanghe","spear_daji",21,2,1],["guojia","mage_moulue",22,1,2],["xunyu","healer_xianshu",21,3,2],["caocao","cavalry_hubao",22,2,2]]],
  [10, "官渡总决战", "建安五年10月", "caocao", [87,58], 18, 34000, [93000,63500,40500,36], [["caoren","shield_baier",22,1,0],["xuchu","shield_tengjia",22,3,0],["dianwei","infantry_huwei",22,2,0],["zhangliao","cavalry_hubao",23,0,1],["xiahoudun","cavalry_hubao",22,4,1],["zhanghe","spear_daji",22,2,1],["guojia","mage_moulue",23,1,2],["xunyu","healer_xianshu",22,3,2],["caocao","cavalry_hubao",23,2,2]]],
    ] as StageTuple[]).map(buildStage),
  },
  {
    id: "chibi", title: "赤壁之战", subtitle: "孙刘联军共拒八十万曹军，草船借箭、苦肉诈降、借东风火烧连环战船！", unlockLordLv: 10,
    bannerTheme: {"bg1":"#991b1b","bg2":"#450a0a","accent":"#fb923c","bossHeroId":"zhouyu"},
    stages: ([
  [1, "长坂当阳", "建安十三年冬", "zhaoyun", [16,62], 20, 22000, [62000,44000,26000,24], [["huanggai","shield_baier",16,1,0],["zhoutai","shield_tengjia",16,3,0],["ganning","infantry_xianzhen",16,2,0],["sunce","cavalry_hubao",16,0,1],["zhaoyun","spear_daji",17,4,1],["zhouyu","mage_moulue",17,1,2],["zhugeliang","mage_yaoshu",17,2,2],["sunshangxiang","archer_wudang",16,3,2],["daqiao","healer_xianshu",16,2,3]]],
  [2, "舌战群儒", "建安十三年冬", "zhangzhao", [25,34], 20, 24400, [68000,48000,29000,27], [["huanggai","shield_baier",17,1,0],["zhoutai","shield_tengjia",17,3,0],["ganning","infantry_xianzhen",17,2,0],["sunce","cavalry_hubao",17,0,1],["zhaoyun","spear_daji",18,4,1],["zhouyu","mage_moulue",18,1,2],["zhugeliang","mage_yaoshu",18,2,2],["sunshangxiang","archer_wudang",17,3,2],["daqiao","healer_xianshu",17,2,3]]],
  [3, "三江口水战", "建安十三年冬", "ganning", [34,60], 20, 26800, [74000,52000,32000,30], [["huanggai","shield_baier",18,1,0],["zhoutai","shield_tengjia",18,3,0],["ganning","infantry_xianzhen",18,2,0],["sunce","cavalry_hubao",18,0,1],["zhaoyun","spear_daji",19,4,1],["zhouyu","mage_moulue",19,1,2],["zhugeliang","mage_yaoshu",19,2,2],["sunshangxiang","archer_wudang",18,3,2],["daqiao","healer_xianshu",18,2,3]]],
  [4, "蒋干盗书", "建安十三年冬", "zhouyu", [44,32], 20, 29200, [80000,56000,35000,33], [["huanggai","shield_baier",19,1,0],["zhoutai","shield_tengjia",19,3,0],["ganning","infantry_xianzhen",19,2,0],["sunce","cavalry_hubao",19,0,1],["zhaoyun","spear_daji",20,4,1],["zhouyu","mage_moulue",20,1,2],["zhugeliang","mage_yaoshu",20,2,2],["sunshangxiang","archer_wudang",19,3,2],["daqiao","healer_xianshu",19,2,3]]],
  [5, "草船借箭", "建安十三年冬", "zhugeliang", [52,62], 20, 31600, [86000,60000,38000,36], [["huanggai","shield_baier",20,1,0],["zhoutai","shield_tengjia",20,3,0],["ganning","infantry_xianzhen",20,2,0],["sunce","cavalry_hubao",20,0,1],["zhaoyun","spear_daji",21,4,1],["zhouyu","mage_moulue",21,1,2],["zhugeliang","mage_yaoshu",21,2,2],["sunshangxiang","archer_wudang",20,3,2],["daqiao","healer_xianshu",20,2,3]]],
  [6, "黄盖苦肉", "建安十三年冬", "huanggai", [60,36], 20, 34000, [92000,64000,41000,39], [["huanggai","shield_baier",21,1,0],["zhoutai","shield_tengjia",21,3,0],["ganning","infantry_xianzhen",21,2,0],["sunce","cavalry_hubao",21,0,1],["zhaoyun","spear_daji",22,4,1],["zhouyu","mage_moulue",22,1,2],["zhugeliang","mage_yaoshu",22,2,2],["sunshangxiang","archer_wudang",21,3,2],["daqiao","healer_xianshu",21,2,3]]],
  [7, "庞统献连环", "建安十三年冬", "pangtong", [68,64], 20, 36400, [98000,68000,44000,42], [["huanggai","shield_baier",22,1,0],["zhoutai","shield_tengjia",22,3,0],["ganning","infantry_xianzhen",22,2,0],["sunce","cavalry_hubao",22,0,1],["zhaoyun","spear_daji",23,4,1],["zhouyu","mage_moulue",23,1,2],["zhugeliang","mage_yaoshu",23,2,2],["sunshangxiang","archer_wudang",22,3,2],["daqiao","healer_xianshu",22,2,3]]],
  [8, "南屏借东风", "建安十三年冬", "zhugeliang", [76,34], 20, 38800, [104000,72000,47000,45], [["huanggai","shield_baier",23,1,0],["zhoutai","shield_tengjia",23,3,0],["ganning","infantry_xianzhen",23,2,0],["sunce","cavalry_hubao",23,0,1],["zhaoyun","spear_daji",24,4,1],["zhouyu","mage_moulue",24,1,2],["zhugeliang","mage_yaoshu",24,2,2],["sunshangxiang","archer_wudang",23,3,2],["daqiao","healer_xianshu",23,2,3]]],
  [9, "火烧赤壁", "建安十三年冬", "zhouyu", [84,58], 20, 41200, [110000,76000,50000,48], [["huanggai","shield_baier",24,1,0],["zhoutai","shield_tengjia",24,3,0],["ganning","infantry_xianzhen",24,2,0],["sunce","cavalry_hubao",24,0,1],["zhaoyun","spear_daji",25,4,1],["zhouyu","mage_moulue",25,1,2],["zhugeliang","mage_yaoshu",25,2,2],["sunshangxiang","archer_wudang",24,3,2],["daqiao","healer_xianshu",24,2,3]]],
  [10, "华容道义释", "建安十三年冬", "guanyu", [88,30], 20, 43600, [116000,80000,53000,51], [["huanggai","shield_baier",25,1,0],["zhoutai","shield_tengjia",25,3,0],["ganning","infantry_xianzhen",25,2,0],["sunce","cavalry_hubao",25,0,1],["zhaoyun","spear_daji",26,4,1],["zhouyu","mage_moulue",26,1,2],["zhugeliang","mage_yaoshu",26,2,2],["sunshangxiang","archer_wudang",25,3,2],["daqiao","healer_xianshu",25,2,3]]],
    ] as StageTuple[]).map(buildStage),
  },
];

export function scaleCampaignEnemies(enemies: EnemyUnitSpec[], diff: CampaignDifficulty): EnemyUnitSpec[] {
  const addLv = diff === 'elite' ? 5 : diff === 'hard' ? 10 : 0;
  return enemies.map((e) => ({ ...e, level: e.level + addLv }));
}

/**
 * 原版招牌策略解谜玩法：《操练战法》
 * 系统提供固定校场兵力池，玩家必须利用兵种相克、骑兵绕后、盾挡弓、孤路藤甲排阵破敌！
 */
export interface DrillStageDef {
  id: string;
  idx: number;
  title: string;
  hint: string;
  rewardIngots: number;
  rewardSoulStones: number;
  allowedHeroIds: string[]; // 本关校场限定可上阵兵团
  presetLevel: number;
  defaultSlots: FormationSlot[];
  enemies: EnemyUnitSpec[];
}

type DrillTuple = [
  id: string,
  idx: number,
  title: string,
  hint: string,
  rewardIngots: number,
  rewardSoulStones: number,
  allowedHeroIds: string[],
  presetLevel: number,
  defaultSlots: SlotTuple[],
  enemies: EnemyTuple[],
];

const RAW_DRILL_STAGES: DrillTuple[] = [
  ["drill_1", 1, "第一关 · 盾兵演练", "【战法要诀】敌军两翼矛兵护卫骑兵。将3队盾兵顶在最前排抗住冲击即可稳操胜券！", 30, 15, ["caoren","buzhi","weiyan"], 8, [["caoren",2,1],["buzhi",1,0],["weiyan",3,0]], [["guosi","spear_base",8,1,0],["guosi","spear_base",8,3,0],["jinxuan","cavalry_base",8,2,1]]],
  ["drill_2", 2, "第二关 · 铁骑突后", "【战法要诀】敌方中路盾兵极肉，后排藏有高伤策士与弓手！将骑兵部署在上下空排（第1、5横排），开战后直插敌军后排秒杀脆皮！", 40, 20, ["caoren","guanyu","lvbu","caiyan"], 10, [["caoren",2,0],["guanyu",2,1],["lvbu",2,2],["caiyan",2,3]], [["dongzhuo","shield_baier",11,2,0],["haozhao","shield_big",10,2,1],["zhangjiao","mage_yaoshu",11,1,3],["huangzhong","archer_wudang",11,3,3]]],
  ["drill_3", 3, "第三关 · 策士破重甲", "【战法要诀】敌军清一色重甲铁桶阵（穿刺弓箭仅80%伤害，而法术策士对其造成150%巨额克制伤害）！用前排护住诸葛亮与周瑜即可瞬间融化重甲！", 45, 20, ["caoren","weiyan","zhugeliang","zhouyu","caiyan"], 11, [["caoren",1,0],["weiyan",3,0],["zhugeliang",1,2],["zhouyu",3,2],["caiyan",2,3]], [["dongzhuo","shield_tengjia",12,1,0],["menghuo","shield_tengjia",12,2,0],["xuchu","shield_baier",12,3,0],["pangde","cavalry_xiliang",11,2,1]]],
  ["drill_4", 4, "第四关 · 长矛拒虎豹", "【战法要诀】敌军四路虎豹骑高速冲锋（参考 4399 第四关攻略）！切勿将脆皮暴露在侧翼，用盾兵与赵云矛兵封堵骑兵冲锋路线，黄忠居中集火！", 50, 25, ["caoren","buzhi","zhaoyun","huangzhong","caiyan"], 12, [["caoren",0,0],["zhaoyun",2,0],["buzhi",4,0],["huangzhong",2,2],["caiyan",2,3]], [["huaxiong","cavalry_hubao",12,0,0],["wenchou","cavalry_hubao",12,2,0],["zhangliao","cavalry_hubao",12,4,0],["lisu","archer_liannu",12,2,2]]],
  ["drill_5", 5, "第五关 · 诱敌深入", "【战法要诀】敌军前排骑兵配后排双神射。将己方盾矛微退一列聚拢防线，待敌骑孤军突入时围歼，同时派遣关羽吕布从边路反切敌弓！", 60, 30, ["caoren","zhaoyun","guanyu","lvbu","zhugeliang","caiyan"], 13, [["caoren",1,1],["zhaoyun",3,1],["guanyu",0,2],["lvbu",4,2],["zhugeliang",2,3],["caiyan",2,4]], [["sunce","cavalry_hubao",13,1,0],["machao","cavalry_hubao",13,3,0],["gaoshun","infantry_xianzhen",13,2,0],["sunshangxiang","archer_wudang",13,1,3],["taishici","archer_wudang",13,3,3],["lusu","healer_xianshu",13,2,4]]],
  ["drill_6", 6, "第六关 · 八门金锁破阵", "【终极考校】曹仁领衔八门金锁大阵！善用战场计略【美人计/缓兵之计】控住敌方核心前排，配合骑兵切后与策士AOE一举破阵！", 80, 40, ["caoren","weiyan","zhaoyun","guanyu","lvbu","zhugeliang","zhouyu","huangzhong","caiyan"], 15, [["caoren",1,0],["weiyan",3,0],["zhaoyun",2,0],["guanyu",0,1],["lvbu",4,1],["zhugeliang",1,2],["zhouyu",3,2],["huangzhong",2,2],["caiyan",2,3]], [["xuchu","shield_baier",15,1,0],["haozhao","shield_tengjia",15,2,0],["dianwei","infantry_huwei",15,3,0],["zhangliao","cavalry_hubao",15,0,1],["dengai","cavalry_xiliang",15,4,1],["simayi","mage_yaoshu",16,1,2],["guojia","mage_moulue",16,3,2],["xiahouyuan","horsearcher_baima",15,2,2],["zhenmi","healer_xianshu",15,2,3]]],
];

export const DRILL_STAGES: DrillStageDef[] = RAW_DRILL_STAGES.map(
  ([id, idx, title, hint, rewardIngots, rewardSoulStones, allowedHeroIds, presetLevel, slots, enemies]) => ({
    id, idx, title, hint, rewardIngots, rewardSoulStones, allowedHeroIds, presetLevel,
    defaultSlots: slots.map(([heroId, row, col]) => ({ heroId, row, col })),
    enemies: toEnemies(enemies),
  })
);

/**
 * 原版【拜访司马徽】七日登录奖励配置
 */
export const SEVEN_DAY_VISIT_REWARDS = [
  { day: 1, label: '第一天', name: '黄金酒爵 ×1（铜钱+30 000）', kind: 'gold' as const, amount: 30000 },
  { day: 2, label: '第二天', name: '名将 · 关平', kind: 'hero' as const, heroId: 'guanping', amount: 1 },
  { day: 3, label: '第三天', name: '九转经验丹 ×20', kind: 'expPills' as const, amount: 20 },
  { day: 4, label: '第四天', name: '军资重宝箱（四资+25 000）', kind: 'chest' as const, amount: 25000 },
  { day: 5, label: '第五天', name: '紫色升星魂石 ×20', kind: 'soulStones' as const, amount: 20 },
  { day: 6, label: '第六天', name: '黄金元宝 ×80', kind: 'ingots' as const, amount: 80 },
  { day: 7, label: '第七天', name: '水镜先生 · 司马徽', kind: 'hero' as const, heroId: 'simahui', amount: 1 },
];

/**
 * 原版七日目标与常规任务配置
 */
export interface GameTaskDef {
  id: string;
  day: number; // 1..7
  tab: 'normal' | 'city' | 'hero';
  title: string;
  target: number;
  getProgress: (s: PlayerState) => number;
  rewardKind: 'gold' | 'expPills' | 'soulStones' | 'ingots' | 'tigerTallies';
  rewardAmount: number;
}

export const GAME_TASKS: GameTaskDef[] = [
  { id: 't_inf_6', day: 1, tab: 'normal', title: '步兵系操练升级到 4 级', target: 4, getProgress: (s) => s.troopLevels.infantry || 1, rewardKind: 'gold', rewardAmount: 25000 },
  { id: 't_hero_2star', day: 1, tab: 'hero', title: '拥有 4 名达到 2 星及以上的武将', target: 4, getProgress: (s) => Object.values(s.heroes).filter((h) => h.stars >= 2).length, rewardKind: 'expPills', rewardAmount: 15 },
  { id: 't_city_2', day: 1, tab: 'city', title: '天下大地图占领 2 座城池', target: 2, getProgress: (s) => s.conqueredCityIds.length, rewardKind: 'soulStones', rewardAmount: 20 },
  { id: 't_palace_6', day: 2, tab: 'city', title: '主城【宫殿】升级至 6 级', target: 6, getProgress: (s) => s.buildings.palace || 1, rewardKind: 'ingots', rewardAmount: 60 },
  { id: 't_cav_5', day: 2, tab: 'normal', title: '骑兵系操练升级到 5 级', target: 5, getProgress: (s) => s.troopLevels.cavalry || 1, rewardKind: 'soulStones', rewardAmount: 25 },
  { id: 't_drill_1', day: 3, tab: 'normal', title: '通关任意 1 关【操练战法】校场演练', target: 1, getProgress: (s) => s.clearedDrills.length, rewardKind: 'expPills', rewardAmount: 20 },
  { id: 't_hero_15', day: 3, tab: 'hero', title: '招募收集达到 15 位三国将领', target: 15, getProgress: (s) => Object.keys(s.heroes).length, rewardKind: 'soulStones', rewardAmount: 30 },
  { id: 't_camp_3star', day: 4, tab: 'normal', title: '在【战役】模式累计获得 6 颗星', target: 6, getProgress: (s) => Object.values(s.campaignStars).reduce((a, b) => a + b, 0), rewardKind: 'ingots', rewardAmount: 100 },
  { id: 't_hero_3star', day: 5, tab: 'hero', title: '将任意 2 名武将升至 3 星', target: 2, getProgress: (s) => Object.values(s.heroes).filter((h) => h.stars >= 3).length, rewardKind: 'soulStones', rewardAmount: 45 },
  { id: 't_city_5', day: 6, tab: 'city', title: '天下大地图占领 5 座城池', target: 5, getProgress: (s) => s.conqueredCityIds.length, rewardKind: 'tigerTallies', rewardAmount: 2 },
  { id: 't_awaken_1', day: 7, tab: 'hero', title: '拥有 1 名四星名将或完成橙将觉醒', target: 1, getProgress: (s) => Object.values(s.heroes).filter((h) => h.stars >= 4 || h.awakened).length, rewardKind: 'tigerTallies', rewardAmount: 3 },
];

/**
 * 原版 PVP【掠夺】随机对手城池生成器
 */
export interface PlunderTarget {
  lordName: string;
  lordLevel: number;
  legionName: string;
  power: number;
  lootGold: number;
  lootWood: number;
  lootStone: number;
  lootIron: number;
  dropSoulHeroId: string;
  enemies: EnemyUnitSpec[];
}

const RIVAL_NAMES = ['常山赵子白', '江东小霸王', '卧龙吟风', '虎痴许仲康', '西凉锦马超', '邺城铜雀主', '乱世枭雄', '汉中定军侯', '逍遥津张文远', '赤壁周公瑾'];
const RIVAL_LEGIONS = ['火凤燎原', '虎豹铁骑', '桃园结义', '江东水师', '铜雀天团', '八阵图'];
const PLUNDER_POOL = ['caoren', 'weiyan', 'dongzhuo', 'zhaoyun', 'guanyu', 'lvbu', 'zhangliao', 'zhugeliang', 'zhouyu', 'huangzhong', 'caiyan', 'huatuo', 'simayi', 'sunshangxiang'];

export function rollPlunderTarget(lordLevel: number): PlunderTarget {
  const lv = Math.max(5, lordLevel + Math.floor(Math.random() * 5) - 2);
  const shuffled = [...PLUNDER_POOL].sort(() => Math.random() - 0.5);
  const count = Math.min(12, Math.max(6, Math.floor(lv * 0.75)));
  const picked = shuffled.slice(0, count);
  const enemies: EnemyUnitSpec[] = picked.map((heroId, i) => ({
    heroId,
    troopId: i < 3 ? 'shield_big' : i < 5 ? 'cavalry_heavy' : i < 7 ? 'archer_liannu' : 'mage_junshi',
    level: lv,
    row: i % 5,
    col: Math.min(3, Math.floor(i / 3)),
  }));
  return {
    lordName: RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)],
    lordLevel: lv,
    legionName: RIVAL_LEGIONS[Math.floor(Math.random() * RIVAL_LEGIONS.length)],
    power: count * lv * 135,
    lootGold: 26000 + lv * 2400,
    lootWood: 18000 + lv * 1600,
    lootStone: 11000 + lv * 950,
    lootIron: 7500 + lv * 680,
    dropSoulHeroId: picked[0],
    enemies,
  };
}
