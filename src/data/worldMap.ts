import { WorldCity } from '../types/game';
import { buildWorldCity, CityTuple, EXTRA_PANORAMA_CITIES } from './worldMapExtra';

/**
 * 原版《小小军团：合战三国》三国历史沙盘大地图
 * 包含中原、司隶、关中、河北、徐州、扬州、荆州、益州等核心历史名城与要塞，
 * 完整还原“攻占名城 → 拜访招募对应紫将”与道路开拓机制。
 */
const RAW_CORE_WORLD_CITIES: CityTuple[] = [
  ["yingchuan", "颍川", "豫州", "capital", "player", "主公", 1, 1396, 884, ["xuchang","chenliu","nanyang","runan"], "汉末名郡，人杰地灵，乃主公起兵立业之根基所在。", [8000,5000,3000,1500], []],
  ["chenliu", "陈留", "兖州", "normal", "wei", "曹操", 4, 1510, 822, ["yingchuan","xuchang","puyang","qiaoxian"], "中原要冲，曹操起兵讨董之地，四通八达。", [12000,8000,4500,2000], [["guosi","spear_base",4,1,0],["buzhi","shield_base",4,2,0],["leibo","infantry_base",4,3,0],["jinxuan","cavalry_base",4,0,1],["lisu","archer_base",4,2,2]]],
  ["xuchang", "许昌", "豫州", "famous", "wei", "曹操", 8, 1472, 874, ["yingchuan","chenliu","luoyang","puyang"], "曹操奉天子迁都于此，屯田积谷，号令天下。攻克后可拜访名将【典韦】。", [22000,14000,8000,4000], [["dianwei","infantry_heavy",8,2,0],["caoren","shield_big",8,1,0],["guohuai","shield_base",7,3,0],["xiahoudun","cavalry_base",8,0,1],["yujin","infantry_base",7,4,1],["caopi","archer_base",7,2,2],["xunyu","healer_base",8,2,3]], "dianwei"],
  ["runan", "汝南", "豫州", "normal", "qun", "袁术", 5, 1488, 944, ["yingchuan","qiaoxian","shouchun","nanyang"], "豫州大郡，沃野千里，乃袁氏故里。", [15000,10000,5500,2500], [["leibo","infantry_base",5,1,0],["buzhi","shield_base",5,2,0],["guosi","spear_base",5,3,0],["jinxuan","cavalry_base",5,4,1],["lisu","archer_base",5,1,2],["miheng","healer_base",5,2,3]]],
  ["luoyang", "洛阳", "司隶", "famous", "qun", "董卓", 14, 1344, 836, ["xuchang","changan","nanyang","ye"], "东汉故都，天下之中，八关拱卫。攻克后可拜访绝世名将【貂蝉】。", [42000,26000,18000,9000], [["dongzhuo","shield_big",14,2,0],["huaxiong","cavalry_heavy",14,1,0],["gaoshun","infantry_xianzhen",13,3,0],["diaochan","infantry_heavy",14,2,1],["guosi","spear_heavy",13,0,1],["jiaxu","mage_junshi",14,2,2],["chengong","mage_base",13,3,2],["lisu","archer_liannu",13,1,2],["huatuo","healer_yuyi",14,2,3]], "diaochan"],
  ["changan", "长安", "司隶", "famous", "qun", "吕布", 22, 1222, 858, ["luoyang","tianshui","hanzhong"], "西京雄都，关中天险，飞将吕布镇守于此！攻克后可拜访天下第一武将【吕布】。", [85000,55000,40000,22000], [["lvbu","cavalry_hubao",22,2,0],["dongzhuo","shield_tengjia",21,1,0],["huaxiong","cavalry_xiliang",21,3,0],["gaoshun","infantry_xianzhen",21,0,0],["zhangliao","cavalry_hubao",21,4,0],["diaochan","infantry_huwei",21,2,1],["pangde","cavalry_xiliang",20,1,1],["jiaxu","mage_yaoshu",21,2,2],["zuoci","mage_moulue",21,3,2],["zhangjiao","mage_yaoshu",20,1,2],["huatuo","healer_xianshu",21,2,3],["zhurong","horsearcher_xiongnu",20,4,2]], "lvbu"],
  ["puyang", "濮阳", "兖州", "normal", "wei", "曹操", 9, 1534, 774, ["chenliu","xuchang","ye","jimo","xiapi"], "黄河渡口重镇，吕布与曹操曾在此激战百日。", [26000,16000,10000,5000], [["caoren","shield_big",9,1,0],["xuchu","shield_big",9,3,0],["xiahoudun","cavalry_heavy",9,2,0],["zhanghe","spear_heavy",9,0,1],["xiahouyuan","horsearcher_lieshe",9,4,1],["guojia","mage_junshi",9,2,2],["caiyan","healer_yuyi",9,2,3]]],
  ["ye", "邺城", "冀州", "famous", "wei", "曹操", 16, 1456, 738, ["luoyang","puyang","beiping"], "河北雄城，铜雀台所在，曹魏北方王业之都。", [52000,32000,22000,12000], [["caocao","cavalry_hubao",16,2,0],["xuchu","shield_baier",16,1,0],["haozhao","shield_tengjia",16,3,0],["xuhuang","spear_daji",15,0,0],["zhanghe","spear_tuchen",15,4,0],["guojia","mage_yaoshu",16,2,2],["simazhao","mage_moulue",15,1,2],["caopi","archer_wudang",15,3,2],["xunyu","healer_xianshu",16,2,3],["zhenmi","healer_fangshu",15,1,3]], "caocao"],
  ["beiping", "北平", "幽州", "normal", "qun", "公孙瓒", 15, 1562, 598, ["ye","jimo"], "幽州边塞重镇，白马义从驰骋北疆之地。", [46000,30000,20000,11000], [["wenchou","cavalry_heavy",15,1,0],["yanliang","spear_daji",15,3,0],["zhaoyun","spear_tuchen",15,2,0],["wenyang","cavalry_hubao",15,0,1],["xiahouyuan","horsearcher_baima",15,2,2],["shamoke","horsearcher_xiongnu",14,4,2],["miheng","healer_yuyi",14,2,3]]],
  ["jimo", "即墨", "青州", "famous", "wei", "司马懿", 17, 1742, 760, ["puyang","beiping","xiapi"], "齐地名城，临海凭险。攻克后可拜访冢虎【司马懿】。", [56000,36000,24000,13000], [["simayi","mage_yaoshu",17,2,2],["simashi","infantry_huwei",17,1,0],["simazhao","mage_moulue",17,3,2],["yanghu","shield_baier",16,2,0],["dengai","cavalry_hubao",17,0,1],["haozhao","shield_tengjia",16,3,0],["xunyou","healer_fangshu",16,2,3],["caozhang","cavalry_xiliang",16,4,1]], "simayi"],
  ["qiaoxian", "谯县", "豫州", "normal", "wei", "曹仁", 7, 1562, 888, ["chenliu","runan","xiapi","shouchun"], "沛国名邑，曹魏宗室故乡。", [19000,12000,7000,3500], [["caoren","shield_big",7,2,0],["yujin","infantry_heavy",7,1,0],["guohuai","shield_base",7,3,0],["caozhang","cavalry_base",7,0,1],["caopi","archer_liannu",7,2,2],["zhenmi","healer_base",7,2,3]]],
  ["xiapi", "下邳", "徐州", "famous", "shu", "刘备", 13, 1634, 866, ["puyang","jimo","qiaoxian","huaiyin"], "徐州重镇，泗水绕城。攻克后可拜访卧龙先生【诸葛亮】。", [38000,24000,16000,8000], [["zhugeliang","mage_yaoshu",13,2,2],["liubei","healer_xianshu",13,2,3],["guanyu","cavalry_heavy",13,1,0],["zhangfei","cavalry_heavy",13,3,0],["guanping","infantry_heavy",12,2,0],["huangyueying","mage_junshi",12,1,2],["zhangren","archer_liannu",12,3,2]], "zhugeliang"],
  ["huaiyin", "淮阴", "徐州", "famous", "shu", "张飞", 12, 1712, 880, ["xiapi","jianye","shouchun"], "淮水南岸兵家必争之地。攻克后可拜访万人敌【张飞】。", [34000,22000,14000,7000], [["zhangfei","cavalry_hubao",12,2,0],["weiyan","shield_big",12,1,0],["guanping","infantry_heavy",12,3,0],["zhaoyun","spear_heavy",12,0,1],["yanyan","archer_liannu",12,2,2],["liubei","healer_yuyi",12,2,3]], "zhangfei"],
  ["shouchun", "寿春", "扬州", "normal", "wu", "孙策", 10, 1592, 958, ["runan","qiaoxian","huaiyin","wanxian","jianye"], "淮南重镇，扼守江淮门户。", [28000,18000,11000,5500], [["sunce","cavalry_heavy",10,2,0],["zhoutai","shield_big",10,1,0],["chengpu","spear_heavy",10,3,0],["taishici","archer_liannu",10,1,2],["daqiao","healer_yuyi",10,2,3],["zhouyu","mage_junshi",10,3,2]]],
  ["wanxian", "皖县", "扬州", "famous", "wu", "黄盖", 11, 1564, 1034, ["shouchun","jianye","yixian","jiangling"], "江北名城，二乔故里。攻克后可拜访江东老将【黄盖】。", [32000,21000,13000,6500], [["huanggai","shield_baier",11,2,0],["xusheng","shield_big",11,1,0],["ganning","infantry_xianzhen",11,3,0],["sunshangxiang","archer_liannu",11,2,2],["xiaoqiao","healer_yuyi",11,2,3],["lusu","healer_yuyi",11,1,3]], "huanggai"],
  ["jianye", "建业", "扬州", "famous", "wu", "孙权", 18, 1702, 982, ["huaiyin","shouchun","wanxian","yixian"], "虎踞龙盘，东吴帝都！攻克后可拜访碧眼紫髯【孙权】。", [64000,42000,28000,15000], [["sunquan","cavalry_hubao",18,2,0],["zhoutai","shield_baier",18,1,0],["huanggai","shield_tengjia",18,3,0],["luxun","infantry_xianzhen",18,0,0],["ganning","infantry_huwei",18,4,0],["zhouyu","mage_yaoshu",18,2,2],["taishici","archer_wudang",18,1,2],["sunshangxiang","archer_wudang",18,3,2],["lusu","healer_xianshu",18,2,3],["daqiao","healer_fangshu",18,1,3]], "sunquan"],
  ["yixian", "黟县", "扬州", "famous", "wu", "孙坚", 16, 1642, 1074, ["wanxian","jianye"], "秦置黟县，属丹阳郡，山川灵秀。攻克后可拜访白衣渡江【吕蒙】。", [52000,36000,24000,12000], [["sunjian","infantry_huwei",16,2,0],["lvmeng","infantry_xianzhen",16,1,0],["xusheng","shield_baier",16,3,0],["lukang","archer_wudang",16,2,2],["zhangzhao","mage_moulue",16,1,2],["zhanghong","mage_junshi",16,3,2],["xiaoqiao","healer_xianshu",16,2,3]], "lvmeng"],
  ["nanyang", "南阳", "荆州", "normal", "shu", "刘备", 6, 1368, 944, ["yingchuan","luoyang","runan","xiangyang"], "卧龙岗所在，北接中原，南控荆襄。", [16000,11000,6000,3000], [["guanping","infantry_base",6,1,0],["weiyan","shield_base",6,2,0],["guosi","spear_base",6,3,0],["guanfeng","archer_base",6,2,2],["liubei","healer_base",6,2,3]]],
  ["xiangyang", "襄阳", "荆州", "famous", "shu", "关羽", 11, 1344, 1002, ["nanyang","jiangling","hanzhong"], "荆州首府，水陆咽喉，铁打的襄阳城。攻克后可拜访神射手【黄忠】。", [32000,22000,14000,7000], [["guanyu","cavalry_heavy",11,2,0],["weiyan","shield_big",11,1,0],["guanping","infantry_heavy",11,3,0],["huangzhong","archer_wudang",11,2,2],["guanfeng","archer_liannu",11,1,2],["pangtong","mage_junshi",11,3,2],["liubei","healer_yuyi",11,2,3]], "huangzhong"],
  ["jiangling", "江陵", "荆州", "famous", "shu", "庞统", 14, 1378, 1068, ["xiangyang","wanxian","chenyang","yongan"], "长江中游重镇，赤壁之战后兵家必争。攻克后可拜访凤雏【庞统】。", [42000,28000,18000,9500], [["pangtong","mage_yaoshu",14,2,2],["zhaoyun","spear_daji",14,1,0],["weiyan","shield_baier",14,2,0],["jiangwei","infantry_xianzhen",14,3,0],["huangzhong","archer_wudang",14,1,2],["huangyueying","mage_moulue",14,3,2],["liubei","healer_xianshu",14,2,3]], "pangtong"],
  ["chenyang", "辰阳", "荆州", "famous", "shu", "魏延", 15, 1285, 1152, ["jiangling","yongan"], "武陵群山险隘，南控蛮夷。攻克后可拜访猛将【魏延】。", [46000,30000,20000,10500], [["weiyan","shield_tengjia",15,2,0],["menghuo","shield_baier",15,1,0],["shamoke","horsearcher_xiongnu",15,3,1],["zhurong","horsearcher_baima",15,1,2],["yanyan","archer_xiandeng",15,2,2],["huatuo","healer_yuyi",15,2,3]], "weiyan"],
  ["yongan", "永安", "益州", "famous", "wei", "张辽", 17, 1248, 1018, ["jiangling","chenyang","chengdu"], "白帝城所在，三峡天险，入蜀咽喉。攻克后可拜访五子良将【张辽】。", [56000,38000,26000,14000], [["zhangliao","cavalry_hubao",17,2,0],["xuhuang","spear_daji",17,1,0],["caoren","shield_baier",17,3,0],["pangde","cavalry_xiliang",17,0,1],["xiahoudun","cavalry_hubao",17,4,1],["guojia","mage_yaoshu",17,2,2],["caiyan","healer_fangshu",17,2,3]], "zhangliao"],
  ["hanzhong", "汉中", "益州", "normal", "shu", "马超", 16, 1142, 918, ["changan","xiangyang","tianshui","chengdu"], "川陕门户，定军山雄峙，兵家必争之要冲。", [50000,34000,22000,12000], [["machao","cavalry_xiliang",16,2,0],["zhaoyun","spear_tuchen",16,1,0],["huangzhong","archer_wudang",16,2,2],["jiangwei","infantry_xianzhen",16,3,0],["zhangren","archer_xiandeng",16,3,2],["liubei","healer_xianshu",16,2,3]]],
  ["tianshui", "天水", "凉州", "famous", "shu", "姜维", 18, 1084, 842, ["changan","hanzhong"], "陇右重镇，麒麟儿姜维故里，西凉铁骑纵横之地。", [62000,40000,28000,16000], [["jiangwei","infantry_xianzhen",18,2,0],["machao","cavalry_xiliang",18,1,0],["pangde","cavalry_xiliang",18,3,0],["dengai","cavalry_hubao",18,0,1],["yanyan","archer_wudang",18,2,2],["zhugeliang","mage_yaoshu",18,1,2],["huatuo","healer_xianshu",18,2,3]], "jiangwei"],
  ["chengdu", "成都", "益州", "famous", "shu", "刘备", 20, 1016, 1028, ["hanzhong","yongan"], "天府之国，季汉帝都！攻克后可拜访巾帼虎女【关凤】。", [76000,50000,34000,18000], [["guanyu","cavalry_hubao",20,1,0],["zhangfei","cavalry_hubao",20,3,0],["zhaoyun","spear_daji",20,2,0],["weiyan","shield_baier",20,0,0],["machao","cavalry_xiliang",20,4,0],["zhugeliang","mage_yaoshu",20,2,2],["pangtong","mage_moulue",20,1,2],["huangzhong","archer_wudang",20,3,2],["guanfeng","archer_wudang",20,0,2],["liubei","healer_xianshu",20,2,3]], "guanfeng"],
];

const CORE_WORLD_CITIES: WorldCity[] = RAW_CORE_WORLD_CITIES.map(buildWorldCity);

// 合并核心 25 城与全中国广角扩展 56 城（共 81 城），并自动补齐双向行军道路连通性
export const WORLD_CITIES: WorldCity[] = [...CORE_WORLD_CITIES, ...EXTRA_PANORAMA_CITIES].map((c) => ({
  ...c,
  neighbors: [...c.neighbors],
}));

export const WORLD_CITY_MAP: Record<string, WorldCity> = Object.fromEntries(
  WORLD_CITIES.map((c) => [c.id, c])
);

for (const city of WORLD_CITIES) {
  for (const nid of city.neighbors) {
    const nb = WORLD_CITY_MAP[nid];
    if (nb && !nb.neighbors.includes(city.id)) {
      nb.neighbors.push(city.id);
    }
  }
}
