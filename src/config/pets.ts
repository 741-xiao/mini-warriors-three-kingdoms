import { PetId } from '../types/game';

export interface PetDef {
  id: PetId;
  name: string;
  subtitle: string;
  desc: string;
  color: string;
}

export const PETS: Record<PetId, PetDef> = {
  azure_crane: { id: 'azure_crane', name: '青羽灵鹤', subtitle: '风行', desc: '环绕武将，提升战场气势。', color: '#5bc4ef' },
  jade_turtle: { id: 'jade_turtle', name: '碧玉灵龟', subtitle: '护阵', desc: '沉稳守护，适合前排武将。', color: '#62c88a' },
  crimson_fox: { id: 'crimson_fox', name: '赤焰灵狐', subtitle: '灼影', desc: '火光随行，强化攻击表现。', color: '#ed6a4c' },
  moon_rabbit: { id: 'moon_rabbit', name: '月宫玉兔', subtitle: '灵愈', desc: '月光相伴，适合谋士与医者。', color: '#d7e7ff' },
  golden_qilin: { id: 'golden_qilin', name: '鎏金麒麟', subtitle: '祥瑞', desc: '稀有祥兽，环绕时会发出金光。', color: '#f1bd55' },
  shadow_wolf: { id: 'shadow_wolf', name: '玄影战狼', subtitle: '追猎', desc: '暗影随行，适合骑兵与猛将。', color: '#ae8be5' },
};

export const PET_IDS = Object.keys(PETS) as PetId[];
