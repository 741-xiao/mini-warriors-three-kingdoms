import extractedRaw from './extracted4399.json';
import {
  ActiveSkillDef,
  BaseTroopCategory,
  Faction,
  HeroQuality,
  HeroTemplate,
  PassiveSkillDef,
  SkillEffectType,
} from '../types/game';

interface ExtractedHeroDetail {
  name: string;
  stats: { force: number; politics: number; intellect: number; charm: number };
  bio: string;
  obtain: string;
  sprite: string;
  passives: { name: string; unlock: string; desc: string }[];
}

const extracted = extractedRaw as {
  skillsByHero: Record<string, { skillName: string; skillDesc: string }>;
  heroDetails: Record<string, ExtractedHeroDetail>;
};

interface HeroSeed {
  id: string;
  name: string;
  faction: Faction;
  quality: HeroQuality;
  category: BaseTroopCategory;
  defaultTroopId: string;
  force: number;
  intellect: number;
  politics: number;
  charm: number;
  cityUnlock?: string;
  isFemale?: boolean;
  hasBeard?: boolean;
  effectType?: SkillEffectType;
  fallbackSkill?: ActiveSkillDef;
}

const FACTION_COLORS: Record<Faction, { primary: string; secondary: string }> = {
  wei: { primary: '#2d5ca8', secondary: '#7fa8e8' },
  shu: { primary: '#2f8a4b', secondary: '#8ad49c' },
  wu: { primary: '#c73a32', secondary: '#f28b79' },
  qun: { primary: '#8e5a2b', secondary: '#dfb46a' },
};

const HERO_SEEDS: HeroSeed[] = [
  // ==================== 蜀国名将 ====================
  { id: 'zhugeliang', name: '诸葛亮', faction: 'shu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 54, intellect: 100, politics: 98, charm: 96, cityUnlock: '下邳', effectType: 'aoe_knockback' },
  { id: 'guanyu', name: '关羽', faction: 'shu', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 98, intellect: 78, politics: 64, charm: 94, hasBeard: true, effectType: 'aoe_damage' },
  { id: 'zhangfei', name: '张飞', faction: 'shu', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 99, intellect: 46, politics: 35, charm: 78, cityUnlock: '淮阴', hasBeard: true, effectType: 'aoe_stun' },
  { id: 'zhaoyun', name: '赵云', faction: 'shu', quality: 'purple', category: 'spear', defaultTroopId: 'spear_base', force: 97, intellect: 79, politics: 66, charm: 95, effectType: 'aoe_damage' },
  { id: 'machao', name: '马超', faction: 'shu', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 97, intellect: 52, politics: 40, charm: 84, effectType: 'aoe_knockback' },
  { id: 'huangzhong', name: '黄忠', faction: 'shu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 93, intellect: 62, politics: 52, charm: 80, cityUnlock: '襄阳', hasBeard: true, effectType: 'snipe_ranged' },
  { id: 'liubei', name: '刘备', faction: 'shu', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 76, intellect: 78, politics: 86, charm: 99, hasBeard: true, effectType: 'aoe_heal' },
  { id: 'pangtong', name: '庞统', faction: 'shu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 44, intellect: 97, politics: 88, charm: 72, cityUnlock: '江陵', effectType: 'aoe_damage' },
  { id: 'jiangwei', name: '姜维', faction: 'shu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 90, intellect: 91, politics: 74, charm: 86, effectType: 'lifesteal_slash' },
  { id: 'weiyan', name: '魏延', faction: 'shu', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 92, intellect: 71, politics: 50, charm: 68, cityUnlock: '辰阳', effectType: 'lifesteal_slash' },
  { id: 'guanfeng', name: '关凤', faction: 'shu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 85, intellect: 68, politics: 55, charm: 88, cityUnlock: '成都', isFemale: true, effectType: 'aoe_damage' },
  { id: 'huangyueying', name: '黄月英', faction: 'shu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 42, intellect: 94, politics: 88, charm: 84, isFemale: true, effectType: 'aoe_damage' },
  { id: 'guanping', name: '关平', faction: 'shu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 84, intellect: 74, politics: 62, charm: 82, effectType: 'aoe_damage' },
  { id: 'yanyan', name: '严颜', faction: 'shu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 85, intellect: 72, politics: 64, charm: 83, hasBeard: true, effectType: 'snipe_hero' },
  { id: 'shamoke', name: '沙摩柯', faction: 'shu', quality: 'purple', category: 'horsearcher', defaultTroopId: 'horsearcher_base', force: 86, intellect: 40, politics: 30, charm: 62, effectType: 'aoe_knockback' },

  // ==================== 魏国名将 ====================
  { id: 'caocao', name: '曹操', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 82, intellect: 93, politics: 96, charm: 97, hasBeard: true, effectType: 'team_buff_atk' },
  { id: 'simayi', name: '司马懿', faction: 'wei', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 64, intellect: 98, politics: 95, charm: 88, cityUnlock: '即墨', hasBeard: true, effectType: 'aoe_damage' },
  { id: 'guojia', name: '郭嘉', faction: 'wei', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 38, intellect: 98, politics: 86, charm: 90, effectType: 'aoe_stun' },
  { id: 'xunyu', name: '荀彧', faction: 'wei', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 40, intellect: 95, politics: 99, charm: 94, effectType: 'aoe_heal' },
  { id: 'xunyou', name: '荀攸', faction: 'wei', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 42, intellect: 93, politics: 88, charm: 84, effectType: 'aoe_heal' },
  { id: 'xiahoudun', name: '夏侯惇', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 91, intellect: 65, politics: 72, charm: 84, effectType: 'aoe_knockback' },
  { id: 'xiahouyuan', name: '夏侯渊', faction: 'wei', quality: 'purple', category: 'horsearcher', defaultTroopId: 'horsearcher_base', force: 90, intellect: 64, politics: 58, charm: 80, effectType: 'snipe_ranged' },
  { id: 'zhangliao', name: '张辽', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 94, intellect: 84, politics: 68, charm: 88, cityUnlock: '永安', effectType: 'aoe_damage' },
  { id: 'dianwei', name: '典韦', faction: 'wei', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 96, intellect: 40, politics: 32, charm: 74, cityUnlock: '许昌', effectType: 'aoe_knockback' },
  { id: 'xuchu', name: '许褚', faction: 'wei', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 96, intellect: 38, politics: 30, charm: 72, effectType: 'reflect_shield' },
  { id: 'caoren', name: '曹仁', faction: 'wei', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 88, intellect: 76, politics: 70, charm: 84, effectType: 'reflect_shield' },
  { id: 'haozhao', name: '郝昭', faction: 'wei', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 84, intellect: 82, politics: 74, charm: 80, effectType: 'reflect_shield' },
  { id: 'zhanghe', name: '张郃', faction: 'wei', quality: 'purple', category: 'spear', defaultTroopId: 'spear_base', force: 90, intellect: 78, politics: 66, charm: 82, effectType: 'aoe_damage' },
  { id: 'xuhuang', name: '徐晃', faction: 'wei', quality: 'purple', category: 'spear', defaultTroopId: 'spear_base', force: 91, intellect: 76, politics: 62, charm: 81, effectType: 'aoe_damage' },
  { id: 'yujin', name: '于禁', faction: 'wei', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 84, intellect: 75, politics: 66, charm: 74, effectType: 'team_buff_spd' },
  { id: 'pangde', name: '庞德', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 93, intellect: 65, politics: 52, charm: 78, effectType: 'aoe_damage' },
  { id: 'dengai', name: '邓艾', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 88, intellect: 90, politics: 84, charm: 80, effectType: 'aoe_stun' },
  { id: 'caopi', name: '曹丕', faction: 'wei', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 74, intellect: 84, politics: 88, charm: 85, effectType: 'aoe_damage' },
  { id: 'caozhang', name: '曹彰', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 91, intellect: 56, politics: 45, charm: 76, effectType: 'aoe_damage' },
  { id: 'zhenmi', name: '甄宓', faction: 'wei', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 36, intellect: 84, politics: 82, charm: 98, isFemale: true, effectType: 'aoe_heal' },
  { id: 'caiyan', name: '蔡琰', faction: 'wei', quality: 'purple', category: 'healer', defaultTroopId: 'healer_yuyi', force: 34, intellect: 90, politics: 84, charm: 96, isFemale: true, effectType: 'aoe_stun' },
  { id: 'simashi', name: '司马师', faction: 'wei', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 76, intellect: 90, politics: 90, charm: 84, effectType: 'team_buff_atk' },
  { id: 'simazhao', name: '司马昭', faction: 'wei', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 57, intellect: 87, politics: 88, charm: 80, effectType: 'clone_ally' },
  { id: 'yanghu', name: '羊祜', faction: 'wei', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 74, intellect: 90, politics: 92, charm: 95, effectType: 'aoe_heal' },
  { id: 'wenyang', name: '文鸯', faction: 'wei', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 95, intellect: 68, politics: 50, charm: 82, effectType: 'aoe_knockback' },

  // ==================== 吴国名将 ====================
  { id: 'zhouyu', name: '周瑜', faction: 'wu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 76, intellect: 97, politics: 88, charm: 96, effectType: 'aoe_damage' },
  { id: 'luxun', name: '陆逊', faction: 'wu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 74, intellect: 96, politics: 92, charm: 92, effectType: 'aoe_damage' },
  { id: 'sunce', name: '孙策', faction: 'wu', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 94, intellect: 76, politics: 72, charm: 94, effectType: 'aoe_damage' },
  { id: 'sunquan', name: '孙权', faction: 'wu', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 76, intellect: 84, politics: 90, charm: 94, cityUnlock: '建业', effectType: 'team_buff_spd' },
  { id: 'sunjian', name: '孙坚', faction: 'wu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 92, intellect: 76, politics: 74, charm: 90, hasBeard: true, effectType: 'aoe_damage' },
  { id: 'sunshangxiang', name: '孙尚香', faction: 'wu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 86, intellect: 74, politics: 62, charm: 94, isFemale: true, effectType: 'aoe_damage' },
  { id: 'ganning', name: '甘宁', faction: 'wu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 94, intellect: 76, politics: 52, charm: 80, effectType: 'aoe_damage' },
  { id: 'taishici', name: '太史慈', faction: 'wu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 94, intellect: 72, politics: 60, charm: 84, effectType: 'snipe_hero' },
  { id: 'lvmeng', name: '吕蒙', faction: 'wu', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 86, intellect: 89, politics: 80, charm: 85, cityUnlock: '黟县', effectType: 'aoe_damage' },
  { id: 'zhoutai', name: '周泰', faction: 'wu', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 92, intellect: 56, politics: 48, charm: 78, effectType: 'lifesteal_slash' },
  { id: 'huanggai', name: '黄盖', faction: 'wu', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 86, intellect: 74, politics: 68, charm: 82, cityUnlock: '皖县', hasBeard: true, effectType: 'reflect_shield' },
  { id: 'lusu', name: '鲁肃', faction: 'wu', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 60, intellect: 92, politics: 93, charm: 92, hasBeard: true, effectType: 'aoe_heal' },
  { id: 'lukang', name: '陆抗', faction: 'wu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 76, intellect: 92, politics: 88, charm: 90, effectType: 'aoe_damage' },
  { id: 'daqiao', name: '大乔', faction: 'wu', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 32, intellect: 82, politics: 78, charm: 98, isFemale: true, effectType: 'aoe_heal' },
  { id: 'xiaoqiao', name: '小乔', faction: 'wu', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 32, intellect: 82, politics: 76, charm: 98, isFemale: true, effectType: 'team_buff_atk' },
  { id: 'chengpu', name: '程普', faction: 'wu', quality: 'purple', category: 'spear', defaultTroopId: 'spear_base', force: 84, intellect: 78, politics: 72, charm: 84, hasBeard: true, effectType: 'aoe_damage' },
  { id: 'xusheng', name: '徐盛', faction: 'wu', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 86, intellect: 80, politics: 70, charm: 82, effectType: 'reflect_shield' },
  { id: 'zhangzhao', name: '张昭', faction: 'wu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 32, intellect: 88, politics: 97, charm: 86, hasBeard: true, effectType: 'aoe_stun' },
  { id: 'zhanghong', name: '张纮', faction: 'wu', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 32, intellect: 88, politics: 95, charm: 86, hasBeard: true, effectType: 'team_buff_spd' },
  { id: 'zhugeke', name: '诸葛恪', faction: 'wu', quality: 'purple', category: 'archer', defaultTroopId: 'archer_base', force: 72, intellect: 93, politics: 86, charm: 85, hasBeard: true, effectType: 'team_buff_spd' },

  // ==================== 群雄名将 ====================
  { id: 'lvbu', name: '吕布', faction: 'qun', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 100, intellect: 36, politics: 24, charm: 66, cityUnlock: '长安', effectType: 'aoe_damage' },
  { id: 'simahui', name: '司马徽', faction: 'qun', quality: 'purple', category: 'mage', defaultTroopId: 'mage_junshi', force: 36, intellect: 99, politics: 92, charm: 97, hasBeard: true, effectType: 'team_buff_atk' },
  { id: 'diaochan', name: '貂蝉', faction: 'qun', quality: 'purple', category: 'infantry', defaultTroopId: 'infantry_base', force: 52, intellect: 84, politics: 72, charm: 100, cityUnlock: '洛阳', isFemale: true, effectType: 'aoe_stun' },
  { id: 'zuoci', name: '左慈', faction: 'qun', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 48, intellect: 98, politics: 70, charm: 88, hasBeard: true, effectType: 'aoe_polymorph' },
  { id: 'huatuo', name: '华佗', faction: 'qun', quality: 'purple', category: 'healer', defaultTroopId: 'healer_base', force: 35, intellect: 94, politics: 82, charm: 92, hasBeard: true, effectType: 'aoe_heal' },
  { id: 'jiaxu', name: '贾诩', faction: 'qun', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 48, intellect: 97, politics: 88, charm: 74, hasBeard: true, effectType: 'aoe_damage' },
  { id: 'zhangjiao', name: '张角', faction: 'qun', quality: 'purple', category: 'mage', defaultTroopId: 'mage_base', force: 50, intellect: 92, politics: 84, charm: 95, hasBeard: true, effectType: 'aoe_damage' },
  { id: 'dongzhuo', name: '董卓', faction: 'qun', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 88, intellect: 68, politics: 52, charm: 42, hasBeard: true, effectType: 'aoe_knockback' },
  { id: 'huaxiong', name: '华雄', faction: 'qun', quality: 'purple', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 91, intellect: 52, politics: 40, charm: 66, effectType: 'aoe_damage' },
  { id: 'menghuo', name: '孟获', faction: 'qun', quality: 'purple', category: 'shield', defaultTroopId: 'shield_base', force: 90, intellect: 42, politics: 45, charm: 80, hasBeard: true, effectType: 'lifesteal_slash' },
  { id: 'zhurong', name: '祝融', faction: 'qun', quality: 'purple', category: 'horsearcher', defaultTroopId: 'horsearcher_base', force: 86, intellect: 62, politics: 54, charm: 86, isFemale: true, effectType: 'aoe_damage' },

  // ==================== 经典蓝将 / 绿将（还原原版开局与点将台阵容） ====================
  { id: 'wenchou', name: '文丑', faction: 'qun', quality: 'blue', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 88, intellect: 48, politics: 38, charm: 64, effectType: 'aoe_damage' },
  { id: 'yanliang', name: '颜良', faction: 'qun', quality: 'blue', category: 'spear', defaultTroopId: 'spear_base', force: 88, intellect: 50, politics: 40, charm: 66, effectType: 'aoe_damage' },
  { id: 'gaoshun', name: '高顺', faction: 'qun', quality: 'blue', category: 'infantry', defaultTroopId: 'infantry_base', force: 86, intellect: 72, politics: 62, charm: 78, effectType: 'aoe_knockback' },
  { id: 'chengong', name: '陈宫', faction: 'qun', quality: 'blue', category: 'mage', defaultTroopId: 'mage_base', force: 52, intellect: 88, politics: 84, charm: 78, effectType: 'aoe_damage' },
  { id: 'guosi', name: '郭汜', faction: 'qun', quality: 'green', category: 'spear', defaultTroopId: 'spear_base', force: 74, intellect: 48, politics: 36, charm: 50, effectType: 'aoe_damage' },
  { id: 'jinxuan', name: '金旋', faction: 'qun', quality: 'green', category: 'cavalry', defaultTroopId: 'cavalry_base', force: 72, intellect: 56, politics: 58, charm: 60, effectType: 'aoe_damage' },
  { id: 'buzhi', name: '步骘', faction: 'wu', quality: 'green', category: 'shield', defaultTroopId: 'shield_base', force: 66, intellect: 80, politics: 84, charm: 80, effectType: 'reflect_shield' },
  { id: 'leibo', name: '雷薄', faction: 'qun', quality: 'green', category: 'infantry', defaultTroopId: 'infantry_base', force: 73, intellect: 52, politics: 44, charm: 55, effectType: 'aoe_damage' },
  { id: 'lisu', name: '李肃', faction: 'qun', quality: 'green', category: 'archer', defaultTroopId: 'archer_base', force: 68, intellect: 72, politics: 64, charm: 60, effectType: 'snipe_hero' },
  { id: 'zhangren', name: '张任', faction: 'shu', quality: 'blue', category: 'archer', defaultTroopId: 'archer_base', force: 84, intellect: 78, politics: 65, charm: 78, effectType: 'snipe_ranged' },
  { id: 'guohuai', name: '郭淮', faction: 'wei', quality: 'blue', category: 'shield', defaultTroopId: 'shield_base', force: 80, intellect: 82, politics: 76, charm: 80, effectType: 'reflect_shield' },
  { id: 'miheng', name: '祢衡', faction: 'qun', quality: 'blue', category: 'healer', defaultTroopId: 'healer_base', force: 36, intellect: 84, politics: 62, charm: 68, effectType: 'aoe_heal' },
];

function parseExtractedSkill(name: string, seed: HeroSeed): ActiveSkillDef {
  const raw = extracted.skillsByHero[name];
  const effectType: SkillEffectType =
    seed.effectType ||
    (seed.category === 'healer'
      ? 'aoe_heal'
      : seed.category === 'shield'
      ? 'reflect_shield'
      : 'aoe_damage');

  if (raw) {
    const desc = raw.skillDesc;
    const atkMatch = desc.match(/普通攻击\s*(\d+)\s*次/);
    const cdMatch = desc.match(/每\s*(\d+)\s*秒|(\d+)\s*秒/);
    const hitsMatch = desc.match(/造成\s*(\d+)\s*次/);
    const radMatch = desc.match(/(\d+)\s*范围/);
    const tgtMatch = desc.match(/(\d+)\s*(?:个|名)/);
    const dmgMatch = desc.match(/(\d+(?:\.\d+)?)\s*(?:点)?(?:技能)?(?:伤害|生命|血量)/);

    const triggerType = atkMatch ? 'attacks' : cdMatch ? 'cooldown' : 'attacks';
    const triggerValue = atkMatch
      ? Math.max(3, parseInt(atkMatch[1], 10))
      : cdMatch
      ? Math.max(6, parseInt(cdMatch[1] || cdMatch[2], 10))
      : 6;

    const hits = hitsMatch ? Math.min(5, Math.max(1, parseInt(hitsMatch[1], 10))) : 1;
    const radius = radMatch ? Math.max(85, Math.min(220, parseInt(radMatch[1], 10))) : 120;
    const maxTargets = tgtMatch ? Math.max(1, Math.min(25, parseInt(tgtMatch[1], 10))) : 15;
    let basePower = dmgMatch ? parseFloat(dmgMatch[1]) : 420;
    if (basePower > 3500) {
      // e.g. 黄忠单点 12539.9 -> 缩放到平衡区间仍保持极高一击狙杀威力
      basePower = Math.round(basePower * 0.22);
    }

    return {
      name: raw.skillName,
      triggerType,
      triggerValue,
      effectType,
      radius,
      maxTargets,
      hits,
      basePower: Math.max(180, Math.round(basePower)),
      duration: effectType === 'aoe_stun' || effectType === 'aoe_polymorph' ? 3.5 : 6,
      desc,
    };
  }

  // Fallback for blue/green or custom heroes
  const defaultMap: Record<BaseTroopCategory, ActiveSkillDef> = {
    shield: {
      name: '真·铁壁固守',
      triggerType: 'attacks',
      triggerValue: 5,
      effectType: 'reflect_shield',
      radius: 110,
      maxTargets: 12,
      hits: 1,
      basePower: 320,
      duration: 6,
      desc: '普通攻击5次触发，为自身施加护盾并反弹部分近战伤害，同时恢复生命值。',
    },
    infantry: {
      name: '真·裂阵斩',
      triggerType: 'attacks',
      triggerValue: 5,
      effectType: 'aoe_damage',
      radius: 100,
      maxTargets: 12,
      hits: 2,
      basePower: 310,
      desc: '普通攻击5次触发，对前方100范围内最多12个敌方目标造成2次强力斩击伤害。',
    },
    spear: {
      name: '真·贯阵枪',
      triggerType: 'attacks',
      triggerValue: 5,
      effectType: 'aoe_damage',
      radius: 110,
      maxTargets: 14,
      hits: 2,
      basePower: 330,
      desc: '普通攻击5次触发，横扫长枪对周围110范围内敌军造成2次穿刺技能伤害。',
    },
    cavalry: {
      name: '真·铁骑突袭',
      triggerType: 'attacks',
      triggerValue: 5,
      effectType: 'aoe_knockback',
      radius: 105,
      maxTargets: 14,
      hits: 2,
      basePower: 340,
      desc: '普通攻击5次触发，猛烈冲锋对周围105范围内敌军造成技能伤害并震飞。',
    },
    archer: {
      name: '真·穿云箭',
      triggerType: 'attacks',
      triggerValue: 6,
      effectType: 'snipe_ranged',
      radius: 120,
      maxTargets: 8,
      hits: 1,
      basePower: 680,
      desc: '普通攻击6次触发，狙击敌方高威胁目标造成巨额穿刺技能伤害。',
    },
    mage: {
      name: '真·烈火焚城',
      triggerType: 'attacks',
      triggerValue: 7,
      effectType: 'aoe_damage',
      radius: 125,
      maxTargets: 18,
      hits: 3,
      basePower: 340,
      desc: '普通攻击7次触发，召唤天火对125范围内最多18个敌方目标造成3次法术伤害。',
    },
    healer: {
      name: '真·妙手回春',
      triggerType: 'attacks',
      triggerValue: 5,
      effectType: 'aoe_heal',
      radius: 160,
      maxTargets: 20,
      hits: 1,
      basePower: 520,
      desc: '普通攻击5次触发，为160范围内最多20个受伤友方恢复大量生命值。',
    },
    horsearcher: {
      name: '真·流矢乱射',
      triggerType: 'attacks',
      triggerValue: 6,
      effectType: 'aoe_damage',
      radius: 115,
      maxTargets: 15,
      hits: 3,
      basePower: 310,
      desc: '普通攻击6次触发，策马齐射对115范围内最多15名敌人造成3次技能伤害。',
    },
  };
  return seed.fallbackSkill || defaultMap[seed.category];
}

function buildPassives(name: string, category: BaseTroopCategory, quality: HeroQuality): PassiveSkillDef[] {
  const detail = extracted.heroDetails[name];
  const mult = quality === 'purple' ? 1.0 : quality === 'blue' ? 0.75 : 0.55;
  const defaults: PassiveSkillDef[] =
    category === 'healer'
      ? [
          { name: '奋击(中)', unlockLv: 5, desc: '自身攻击力提升15%', statBonus: { atkPct: 0.15 * mult } },
          { name: '持久(高)', unlockLv: 25, desc: '自身生命值提升25%', statBonus: { hpPct: 0.25 * mult } },
          { name: '振奋(高)', unlockLv: 45, desc: '率领部队攻速提升18%', statBonus: { spdPct: 0.18 * mult } },
          { name: '济世(高)', unlockLv: 55, desc: '自身暴击与部队生命大幅提升', statBonus: { crit: Math.round(15 * mult), troopHpPct: 0.2 * mult } },
        ]
      : category === 'shield'
      ? [
          { name: '铁壁(中)', unlockLv: 5, desc: '自身防御提升20%', statBonus: { defPct: 0.2 * mult } },
          { name: '坚韧(高)', unlockLv: 25, desc: '自身生命提升28%', statBonus: { hpPct: 0.28 * mult } },
          { name: '军神(高)', unlockLv: 45, desc: '率领部队生命提升22%', statBonus: { troopHpPct: 0.22 * mult } },
          { name: '不动(高)', unlockLv: 55, desc: '闪避与防御大幅提升', statBonus: { dodge: Math.round(14 * mult), defPct: 0.25 * mult } },
        ]
      : [
          { name: '奋激(中)', unlockLv: 5, desc: '自身攻击力提升18%', statBonus: { atkPct: 0.18 * mult } },
          { name: '破阵(高)', unlockLv: 25, desc: '率领部队攻击力提升20%', statBonus: { troopAtkPct: 0.2 * mult } },
          { name: '破绽(高)', unlockLv: 45, desc: '自身暴击率大幅提升', statBonus: { crit: Math.round(18 * mult) } },
          { name: '军神(高)', unlockLv: 55, desc: '率领部队攻速与血量全面强化', statBonus: { spdPct: 0.16 * mult, troopHpPct: 0.18 * mult } },
        ];

  if (detail && detail.passives && detail.passives.length >= 2) {
    return defaults.map((def, i) => {
      const p = detail.passives[i];
      if (!p) return def;
      return {
        ...def,
        name: p.name,
        desc: p.desc || def.desc,
      };
    });
  }
  return defaults;
}

function getWeaponStyle(cat: BaseTroopCategory, name: string): HeroTemplate['appearance']['weaponStyle'] {
  if (name === '吕布') return 'halberd';
  if (name === '关羽') return 'blade';
  if (name === '张飞' || name === '赵云' || name === '马超') return 'spear';
  if (name === '典韦' || name === '徐晃') return 'axe';
  switch (cat) {
    case 'shield':
      return 'shield';
    case 'infantry':
      return 'blade';
    case 'spear':
      return 'spear';
    case 'cavalry':
      return 'spear';
    case 'archer':
    case 'horsearcher':
      return 'bow';
    case 'mage':
      return 'fan';
    case 'healer':
      return 'staff';
  }
}

const COURTESY_MAP: Record<string, string> = {
  zhugeliang: '孔明', guanyu: '云长', zhangfei: '益德', zhaoyun: '子龙', machao: '孟起',
  huangzhong: '汉升', liubei: '玄德', pangtong: '士元', jiangwei: '伯约', weiyan: '文长',
  guanfeng: '银屏', huangyueying: '婉贞', guanping: '坦之', yanyan: '希伯', caocao: '孟德',
  simayi: '仲达', guojia: '奉孝', xunyu: '文若', xunyou: '公达', xiahoudun: '元让',
  xiahouyuan: '妙才', zhangliao: '文远', dianwei: '恶来', xuchu: '仲康', caoren: '子孝',
  haozhao: '伯道', zhanghe: '儁乂', xuhuang: '公明', yujin: '文则', pangde: '令明',
  dengai: '士载', caopi: '子桓', caozhang: '子文', zhenmi: '洛神', caiyan: '昭姬',
  simashi: '子元', simazhao: '子上', yanghu: '叔子', wenyang: '次骞', zhouyu: '公瑾',
  luxun: '伯言', sunce: '伯符', sunquan: '仲谋', sunjian: '文台', sunshangxiang: '枭姬',
  ganning: '兴霸', taishici: '子义', lvmeng: '子明', zhoutai: '幼平', huanggai: '公覆',
  lusu: '子敬', lukang: '幼节', zhugeke: '元逊', chengpu: '德谋', xusheng: '文向',
  zhangzhao: '子布', zhanghong: '子纲', lvbu: '奉先', diaochan: '闭月', zuoci: '元放',
  huatuo: '元化', jiaxu: '文和', zhangjiao: '天公', dongzhuo: '仲颖', simahui: '德操',
  gaoshun: '孝父', chengong: '公台', zhangren: '公义', guohuai: '伯济', miheng: '正平',
};

const BATTLE_CRY_MAP: Record<string, string> = {
  lvbu: '谁能挡我？！',
  zhangfei: '燕人张翼德在此！',
  guanyu: '插标卖首之徒！',
  zhaoyun: '吾乃常山赵子龙！',
  zhugeliang: '亮有一计，天雷破阵！',
  zhouyu: '烈火焚江，片帆不留！',
  caocao: '天下英雄，唯孤与君！',
  caiyan: '悲笳一曲，断魂夺魄！',
  huangzhong: '百步穿杨，箭无虚发！',
  dianwei: '恶来临世，寸步不让！',
  simayi: '鹰视狼顾，尽在掌握！',
  simahui: '卧龙凤雏，皆出吾门！',
  luxun: '火烧连营七百里！',
  weiyan: '谁敢杀我？！',
  diaochan: '将军且慢动手~',
  huatuo: '悬壶济世，妙手回春！',
};

const EXCLUSIVE_TROOP_MAP: Record<string, string> = {
  weiyan: 'shield_wugang',
  yujin: 'shield_wugang',
  guohuai: 'shield_wugang',
  huangyueying: 'archer_toushi',
  lukang: 'archer_toushi',
  zhugeke: 'archer_toushi',
  zhenmi: 'healer_yinyang',
  caiyan: 'healer_yinyang',
  huatuo: 'healer_yinyang',
  simahui: 'healer_yinyang',
};

/** 缺少原作立绘的武将统一使用拆分后的自定义 Q 版透明角色立绘（保留全部 32 位原作立绘不变） */
const CUSTOM_HERO_SPRITE_MAP: Record<string, string> = {
  // 蜀
  zhaoyun: '/assets/heroes/custom/custom_spear_gold.png',
  huangzhong: '/assets/heroes/custom/custom_archer_green.png',
  weiyan: '/assets/heroes/custom/custom_knight_red.png',
  guanfeng: '/assets/heroes/custom/custom_archer_ponytail.png',
  huangyueying: '/assets/heroes/custom/custom_mage_book.png',
  shamoke: '/assets/heroes/custom/custom_warrior_skull.png',
  zhangren: '/assets/heroes/custom/custom_archer_green.png',
  // 魏
  simayi: '/assets/heroes/custom/custom_strategist_purple.png',
  guojia: '/assets/heroes/custom/custom_wei_strategist.png',
  xunyou: '/assets/heroes/custom/custom_healer_gourd.png',
  xiahoudun: '/assets/heroes/custom/custom_wu_cavalry.png',
  xiahouyuan: '/assets/heroes/custom/custom_archer_green.png',
  zhangliao: '/assets/heroes/custom/custom_wu_cavalry.png',
  dianwei: '/assets/heroes/custom/custom_general_axe.png',
  xuchu: '/assets/heroes/custom/custom_warrior_hammer.png',
  zhanghe: '/assets/heroes/custom/custom_spear_gold.png',
  xuhuang: '/assets/heroes/custom/custom_general_axe.png',
  caopi: '/assets/heroes/custom/custom_knight_blue.png',
  caozhang: '/assets/heroes/custom/custom_wu_cavalry.png',
  zhenmi: '/assets/heroes/custom/custom_beauty_pink.png',
  wenyang: '/assets/heroes/custom/custom_spear_gold.png',
  guohuai: '/assets/heroes/custom/custom_knight_blue.png',
  // 吴
  sunce: '/assets/heroes/custom/custom_wu_cavalry.png',
  sunquan: '/assets/heroes/custom/custom_knight_cape.png',
  sunjian: '/assets/heroes/custom/custom_shu_blade.png',
  sunshangxiang: '/assets/heroes/custom/custom_archer_blonde.png',
  taishici: '/assets/heroes/custom/custom_archer_green.png',
  huanggai: '/assets/heroes/custom/custom_warrior_hammer.png',
  lusu: '/assets/heroes/custom/custom_qun_scroll.png',
  xiaoqiao: '/assets/heroes/custom/custom_beauty_pink.png',
  chengpu: '/assets/heroes/custom/custom_spear_gold.png',
  xusheng: '/assets/heroes/custom/custom_knight_red.png',
  zhangzhao: '/assets/heroes/custom/custom_mage_elder_purple.png',
  zhanghong: '/assets/heroes/custom/custom_mage_elder_white.png',
  buzhi: '/assets/heroes/custom/custom_knight_cross.png',
  // 群
  simahui: '/assets/heroes/custom/custom_mage_elder_white.png',
  diaochan: '/assets/heroes/custom/custom_beauty_pink.png',
  huatuo: '/assets/heroes/custom/custom_healer_gourd.png',
  jiaxu: '/assets/heroes/custom/custom_strategist_purple.png',
  zhangjiao: '/assets/heroes/custom/custom_mage_blue.png',
  dongzhuo: '/assets/heroes/custom/custom_berserker_horn.png',
  menghuo: '/assets/heroes/custom/custom_warrior_skull.png',
  wenchou: '/assets/heroes/custom/custom_wu_cavalry.png',
  yanliang: '/assets/heroes/custom/custom_shu_blade.png',
  gaoshun: '/assets/heroes/custom/custom_knight_red.png',
  chengong: '/assets/heroes/custom/custom_qun_scroll.png',
  guosi: '/assets/heroes/custom/custom_berserker_horn.png',
  jinxuan: '/assets/heroes/custom/custom_knight_cape.png',
  leibo: '/assets/heroes/custom/custom_knight_cross.png',
  lisu: '/assets/heroes/custom/custom_archer_flower.png',
  miheng: '/assets/heroes/custom/custom_wei_strategist.png',
};

const CUSTOM_CATEGORY_SPRITE_FALLBACK: Record<BaseTroopCategory, string> = {
  infantry: '/assets/heroes/custom/custom_knight_red.png',
  shield: '/assets/heroes/custom/custom_knight_blue.png',
  spear: '/assets/heroes/custom/custom_spear_gold.png',
  cavalry: '/assets/heroes/custom/custom_wu_cavalry.png',
  archer: '/assets/heroes/custom/custom_archer_green.png',
  horsearcher: '/assets/heroes/custom/custom_archer_flower.png',
  mage: '/assets/heroes/custom/custom_mage_blue.png',
  healer: '/assets/heroes/custom/custom_healer_gourd.png',
};

export const HERO_TEMPLATES: Record<string, HeroTemplate> = Object.fromEntries(
  HERO_SEEDS.map((seed) => {
    const detail = extracted.heroDetails[seed.name];
    const qMult = seed.quality === 'purple' ? 1.28 : seed.quality === 'blue' ? 1.05 : 0.88;
    const stats = detail?.stats ?? {
      force: seed.force,
      politics: seed.politics,
      intellect: seed.intellect,
      charm: seed.charm,
    };

    const isFront = seed.category === 'shield' || seed.category === 'infantry' || seed.category === 'spear';
    const isTank = seed.category === 'shield';
    const isMageOrHeal = seed.category === 'mage' || seed.category === 'healer';

    const baseHp = Math.round(
      (isTank ? 11500 : isFront ? 8400 : isMageOrHeal ? 6200 : 7200) *
        qMult *
        (0.85 + stats.force * 0.002 + stats.charm * 0.0015)
    );
    const baseAtk = Math.round(
      (isTank ? 240 : isMageOrHeal ? 340 : 390) *
        qMult *
        (0.75 + Math.max(stats.force, stats.intellect) * 0.0045)
    );
    const baseDef = Math.round((isTank ? 62 : isFront ? 42 : 24) * qMult);
    const baseDodge = Math.round(8 + stats.charm * 0.1);
    const baseCrit = Math.round(12 + Math.max(stats.force, stats.intellect) * 0.14);
    const baseSpd = Number(
      (seed.category === 'cavalry' || seed.category === 'archer' ? 1.15 : 0.95).toFixed(2)
    );

    const colors = FACTION_COLORS[seed.faction];
    const customBio =
      seed.id === 'simahui'
        ? '颍川阳翟隐士，世称“水镜先生”。精通奇门经学与识人之术，向刘备荐举卧龙诸葛亮、凤雏庞统。'
        : seed.id === 'zhugeke'
        ? '诸葛瑾长子、诸葛亮之侄，少以神童著称，孙权临终托孤辅政大臣，统领东吴大军大破魏师于东兴。'
        : undefined;
    const customObtain =
      seed.id === 'simahui'
        ? '主城右侧【拜访司马徽】累计七日获得'
        : seed.cityUnlock
        ? `将星台或占领【${seed.cityUnlock}】拜访`
        : detail?.obtain || '将星台招募';

    const tpl: HeroTemplate = {
      id: seed.id,
      name: seed.name,
      courtesyName: COURTESY_MAP[seed.id] || seed.name[seed.name.length - 1],
      battleCry: BATTLE_CRY_MAP[seed.id] || '全军突击，破敌立功！',
      faction: seed.faction,
      quality: seed.quality,
      category: seed.category,
      defaultTroopId: seed.defaultTroopId,
      exclusiveTroopId: EXCLUSIVE_TROOP_MAP[seed.id],
      stats,
      baseHp,
      baseAtk,
      baseDef,
      baseDodge,
      baseCrit,
      baseSpd,
      bio: customBio || detail?.bio || `${seed.name}，三国时期著名将领，骁勇善战，名震一方。`,
      obtain: customObtain,
      cityUnlock: seed.cityUnlock,
      spriteUrl:
        seed.name === '赵云'
          ? CUSTOM_HERO_SPRITE_MAP.zhaoyun
          : seed.id === 'zhugeke'
          ? '/assets/heroes/诸葛恪.png'
          : detail?.sprite || CUSTOM_HERO_SPRITE_MAP[seed.id] || CUSTOM_CATEGORY_SPRITE_FALLBACK[seed.category],
      appearance: {
        primaryColor: colors.primary,
        secondaryColor: colors.secondary,
        helmetStyle: seed.isFemale
          ? 'hairbun'
          : seed.category === 'mage' || seed.category === 'healer'
          ? 'scholar'
          : seed.name === '吕布'
          ? 'feather'
          : seed.quality === 'purple'
          ? 'crown'
          : 'helmet',
        weaponStyle: getWeaponStyle(seed.category, seed.name),
        hasBeard: seed.hasBeard,
        isFemale: seed.isFemale,
        mounted: seed.category === 'cavalry' || seed.category === 'horsearcher',
      },
      activeSkill: parseExtractedSkill(seed.name, seed),
      passives: buildPassives(seed.name, seed.category, seed.quality),
    };
    return [seed.id, tpl];
  })
);

export const HERO_LIST: HeroTemplate[] = Object.values(HERO_TEMPLATES);

export const FACTION_NAMES: Record<Faction, string> = {
  wei: '魏',
  shu: '蜀',
  wu: '吴',
  qun: '群',
};

export const QUALITY_META: Record<HeroQuality, { label: string; short: string; color: string; bg: string; border: string }> = {
  orange: { label: '神将', short: '神', color: '#f97316', bg: 'linear-gradient(135deg,#9a3412,#ea580c)', border: '#fdba74' },
  purple: { label: '名将', short: '名', color: '#c44dff', bg: 'linear-gradient(135deg,#5e1d8a,#9a2ee0)', border: '#d98cff' },
  blue: { label: '良将', short: '良', color: '#3b9eff', bg: 'linear-gradient(135deg,#1b4d8a,#2b7de0)', border: '#7fc2ff' },
  green: { label: '普将', short: '普', color: '#45c465', bg: 'linear-gradient(135deg,#1d6b34,#2ea852)', border: '#80e69a' },
};
