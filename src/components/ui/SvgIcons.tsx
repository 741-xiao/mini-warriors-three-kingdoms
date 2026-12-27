import React from 'react';
import { BaseTroopCategory, EquipmentAppearanceId, HeroQuality, PetId } from '../../types/game';

interface IconProps {
  size?: number;
  className?: string;
}

/** 阴阳太极八卦图标（原版计略府与战场计略消耗徽章） */
export const IconYinYang: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="14.5" fill="#fff7dc" stroke="#1e1107" strokeWidth="2.5" />
    <path d="M16,1.5 A14.5,14.5 0 0,1 16,30.5 A7.25,7.25 0 0,1 16,16 A7.25,7.25 0 0,0 16,1.5 Z" fill="#231409" />
    <circle cx="16" cy="8.75" r="2.4" fill="#231409" />
    <circle cx="16" cy="23.25" r="2.4" fill="#fff7dc" />
  </svg>
);

/** 铜钱（外圆内方金饼） */
export const IconCoin: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="12" fill="url(#coinGrad)" stroke="#241306" strokeWidth="2.4" />
    <circle cx="14" cy="14" r="9.2" fill="none" stroke="#fff3a8" strokeWidth="1" opacity="0.7" />
    <rect x="10.2" y="10.2" width="7.6" height="7.6" rx="1" fill="#3a2009" stroke="#b87a14" strokeWidth="1.2" />
    <defs>
      <linearGradient id="coinGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe869" />
        <stop offset="55%" stopColor="#f0a818" />
        <stop offset="100%" stopColor="#b86b08" />
      </linearGradient>
    </defs>
  </svg>
);

/** 木材（原版三根捆扎圆木） */
export const IconWood: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
      <rect x="3" y="13" width="17" height="8" rx="4" fill="#9c5a25" />
      <circle cx="20" cy="17" r="4" fill="#deb078" />
      <rect x="6" y="7" width="17" height="8" rx="4" fill="#b86f32" />
      <circle cx="23" cy="11" r="4" fill="#f0c993" />
    </g>
  </svg>
);

/** 石料（青灰矿岩） */
export const IconStone: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <polygon
      points="5,21 3,13 10,6 20,7 25,15 21,22"
      fill="#9aa5b1"
      stroke="#1e140a"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <polygon points="10,7 19,8 16,14 7,13" fill="#cbd5e1" />
  </svg>
);

/** 生铁（玄铁锭） */
export const IconIron: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <polygon
      points="4,20 8,10 20,10 24,20"
      fill="#5c7089"
      stroke="#1a1108"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <polygon points="9,11 19,11 17,15 11,15" fill="#9fb3c8" />
  </svg>
);

/** 元宝（金锭） */
export const IconIngot: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 30 26">
    <ellipse cx="15" cy="10" rx="7" ry="4.5" fill="#fff08a" stroke="#241306" strokeWidth="2.2" />
    <path
      d="M2,11 Q8,16 15,16 Q22,16 28,11 L24,21 Q15,24 6,21 Z"
      fill="url(#ingotG)"
      stroke="#241306"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <defs>
      <linearGradient id="ingotG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe45e" />
        <stop offset="100%" stopColor="#cf7d0a" />
      </linearGradient>
    </defs>
  </svg>
);

/** 军令/体力（原版红底金花兵符圆珠） */
export const IconStamina: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="12" fill="url(#stamG)" stroke="#241306" strokeWidth="2.3" />
    <path d="M14,6 L16.3,11.2 L22,11.8 L17.6,15.5 L18.9,21 L14,18 L9.1,21 L10.4,15.5 L6,11.8 L11.7,11.2 Z" fill="#ffe885" />
    <defs>
      <radialGradient id="stamG" cx="35%" cy="35%">
        <stop offset="0%" stopColor="#ff6b57" />
        <stop offset="100%" stopColor="#a81810" />
      </radialGradient>
    </defs>
  </svg>
);

/** 建筑工匠锤（原版建筑队列图标） */
export const IconHammer: React.FC<IconProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="12" fill="#5c3618" stroke="#e6be6c" strokeWidth="2" />
    <path d="M9,19 L16,12" stroke="#d9a05b" strokeWidth="3.2" strokeLinecap="round" />
    <rect x="13" y="6" width="9" height="5.5" rx="1.5" transform="rotate(45 17.5 8.7)" fill="#cbd5e1" stroke="#1a1108" strokeWidth="1.8" />
  </svg>
);

/** 六维属性圆形厚涂徽章（严格复刻蔡琰界面 6 个大圆图标） */
export const StatBadgeIcon: React.FC<{ kind: 'hp' | 'atk' | 'def' | 'dodge' | 'crit' | 'spd'; size?: number }> = ({
  kind,
  size = 38,
}) => (
  <svg width={size} height={size} viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="20" fill="#2c2520" stroke="#140c06" strokeWidth="2.8" />
    <circle cx="22" cy="22" r="17" fill="none" stroke="#8c7a65" strokeWidth="1.5" />
    {kind === 'hp' && (
      <path
        d="M22,34 C12,26 9,19 11,14 C13,10 18,10 22,15 C26,10 31,10 33,14 C35,19 32,26 22,34 Z"
        fill="#ef3327"
        stroke="#140c06"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    )}
    {kind === 'atk' && (
      <g stroke="#140c06" strokeWidth="2.2" strokeLinejoin="round">
        <polygon points="15,27 29,10 33,14 20,30" fill="#e2e8f0" />
        <line x1="12" y1="32" x2="18" y2="26" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    )}
    {kind === 'def' && (
      <g stroke="#140c06" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M12,12 L32,12 L30,27 L22,34 L14,27 Z" fill="#2563eb" />
        <path d="M15,18 L29,18 M16,24 L28,24" stroke="#93c5fd" strokeWidth="2" />
      </g>
    )}
    {kind === 'dodge' && (
      <g fill="#4ade80" stroke="#140c06" strokeWidth="2">
        <circle cx="22" cy="14" r="3.8" />
        <path d="M16,29 C16,21 28,21 28,29 Z" />
        <circle cx="13" cy="17" r="2.8" fill="#86efac" />
        <circle cx="31" cy="17" r="2.8" fill="#86efac" />
      </g>
    )}
    {kind === 'crit' && (
      <polygon
        points="22,7 26,16 36,12 29,21 37,28 26,27 24,36 19,27 9,30 16,21 10,13 19,16"
        fill="#f97316"
        stroke="#140c06"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    )}
    {kind === 'spd' && (
      <g>
        <path d="M12,14 Q28,12 32,26 Q22,20 12,28 Z" fill="#38bdf8" stroke="#140c06" strokeWidth="2" />
        <polygon points="20,28 31,15 34,18 23,31" fill="#f8fafc" stroke="#140c06" strokeWidth="2" />
      </g>
    )}
  </svg>
);

/** 四格装备手绘粗黑描边 SVG 图标（对齐原版左柜四格装备） */
export const EquipSlotSvg: React.FC<{
  slot: 'weapon' | 'helmet' | 'armor' | 'boots';
  equipped: boolean;
  quality?: HeroQuality;
  appearance?: EquipmentAppearanceId;
  size?: number;
}> = ({ slot, equipped, quality, appearance, size = 46 }) => {
  const uid = React.useId().replace(/:/g, '');
  const palettes: Record<HeroQuality, { edge: string; core: string; glow: string }> = {
    green: { edge: '#5fbc75', core: '#173c2d', glow: '#80e6a1' },
    blue: { edge: '#6bb8f2', core: '#173552', glow: '#a9dcff' },
    purple: { edge: '#bb86f5', core: '#35205e', glow: '#e2c5ff' },
    orange: { edge: '#f3a447', core: '#6f3516', glow: '#ffe1a3' },
  };
  const appearancePalettes: Record<EquipmentAppearanceId, { edge: string; core: string; leatherTop: string; leatherBottom: string; trim: string }> = {
    bronze_han: { edge: '#c98245', core: '#4b2415', leatherTop: '#9d5a2b', leatherBottom: '#351a12', trim: '#f1bd73' },
    jade_dragon: { edge: '#49c5ad', core: '#123c3c', leatherTop: '#2e8b77', leatherBottom: '#102a2c', trim: '#b9ffe0' },
    crimson_flame: { edge: '#e85845', core: '#551b1b', leatherTop: '#a33d2f', leatherBottom: '#351116', trim: '#ffc08a' },
    cloud_silver: { edge: '#9fc8e8', core: '#34475b', leatherTop: '#6b8298', leatherBottom: '#1b2937', trim: '#f0f7ff' },
    black_iron: { edge: '#8e78c9', core: '#231d3c', leatherTop: '#514072', leatherBottom: '#161323', trim: '#dbc8ff' },
    phoenix_gold: { edge: '#f3bf55', core: '#6f3516', leatherTop: '#bd6d28', leatherBottom: '#421d12', trim: '#fff0b2' },
  };
  const qualityPalette = quality ? palettes[quality] : palettes.orange;
  const appearancePalette = appearance ? appearancePalettes[appearance] : null;
  const palette = equipped
    ? {
        edge: appearancePalette?.edge || qualityPalette.edge,
        core: appearancePalette?.core || qualityPalette.core,
        glow: qualityPalette.glow,
        leatherTop: appearancePalette?.leatherTop || '#9d5a2b',
        leatherBottom: appearancePalette?.leatherBottom || '#351a12',
        trim: appearancePalette?.trim || qualityPalette.glow,
      }
    : { edge: '#8993a1', core: '#33404d', glow: '#dce4ee', leatherTop: '#596371', leatherBottom: '#252d35', trim: '#dce4ee' };
  const isEpic = quality === 'purple' || quality === 'orange';
  const isLegendary = quality === 'orange';
  const metal = `url(#equip-${uid}-metal)`;
  const darkMetal = `url(#equip-${uid}-dark)`;
  const leather = `url(#equip-${uid}-leather)`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={slot}>
      <defs>
        <linearGradient id={`equip-${uid}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.glow} />
          <stop offset="42%" stopColor={palette.edge} />
          <stop offset="100%" stopColor={palette.core} />
        </linearGradient>
        <linearGradient id={`equip-${uid}-dark`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.edge} />
          <stop offset="100%" stopColor="#18120e" />
        </linearGradient>
        <linearGradient id={`equip-${uid}-leather`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.leatherTop} />
          <stop offset="100%" stopColor={palette.leatherBottom} />
        </linearGradient>
        <filter id={`equip-${uid}-shadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.2" floodColor="#120a05" floodOpacity="0.78" />
        </filter>
      </defs>
      <circle cx="24" cy="24" r="21" fill={palette.core} opacity={equipped ? 0.22 : 0.12} />
      <circle cx="24" cy="24" r="20.4" fill="none" stroke={palette.edge} strokeWidth="1.2" opacity={equipped ? 0.85 : 0.55} />
      {appearance === 'jade_dragon' && <path d="M5.5 24 Q11 16.5 17 24 Q11 31.5 5.5 24 Z" fill="none" stroke={palette.trim} strokeWidth="0.85" opacity="0.72" />}
      {appearance === 'crimson_flame' && <path d="M7 34 L10.5 28 L9.2 23 L14.5 19 L14 25 L18 28" fill="none" stroke={palette.trim} strokeWidth="0.9" opacity="0.72" />}
      {appearance === 'cloud_silver' && <path d="M30 8.5 Q34 5 38 9 Q41.5 9.5 42 13.3" fill="none" stroke={palette.trim} strokeWidth="0.9" opacity="0.75" />}
      {appearance === 'black_iron' && <path d="M6 14 L10 10 L14 14 L10 18 Z" fill="none" stroke={palette.trim} strokeWidth="0.9" opacity="0.78" />}
      {appearance === 'phoenix_gold' && <path d="M30 37 Q36 34 41.5 28 M32 40 Q39 38.5 43 33" fill="none" stroke={palette.trim} strokeWidth="0.9" opacity="0.74" />}
      <g filter={`url(#equip-${uid}-shadow)`} stroke="#1a100a" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
        {slot === 'weapon' && (
          <g transform="rotate(-15 24 24)">
            <path d="M25.5 5 L31.8 7.3 L27.3 27.4 L22 27.8 Z" fill={metal} />
            <path d="M27.1 7.2 L29.2 8 L25 25.4" fill="none" stroke={palette.glow} strokeWidth="1.05" opacity="0.9" />
            <path d="M21.9 26.1 L27.6 27.2 L25.5 31.7 L20.5 30.5 Z" fill={darkMetal} />
            <path d="M23.8 30.4 L27.1 31.1 L25.1 42 L21.2 40.4 Z" fill={leather} />
            <path d="M20.1 33.7 L27.3 35.3 M20.9 37.2 L26.5 38.5" stroke={palette.glow} strokeWidth="1" />
            <path d="M22 40.1 Q18.2 42.2 16.4 39.5 Q19.8 39.4 21.5 37.9" fill={palette.edge} />
            <path d="M24.8 5.2 L28.8 2.4 L33.4 5.5 L29.9 8.7 Z" fill={palette.trim} />
            {isEpic && <path d="M31.3 11.2 Q36 14.8 34.6 20.2" fill="none" stroke={palette.glow} strokeWidth="1.15" opacity="0.85" />}
            {isLegendary && <circle cx="27.2" cy="15.4" r="1.35" fill="#fff4c2" stroke="none" />}
          </g>
        )}
        {slot === 'helmet' && (
          <g>
            <path d="M10.2 28.5 C10.6 16.7 15.4 9.5 24 9.5 C32.6 9.5 37.4 16.7 37.8 28.5 L34.4 31 L31.8 23.1 L16.2 23.1 L13.6 31 Z" fill={metal} />
            <path d="M17 11.2 L24 4.3 L31 11.2 L28 15.2 L20 15.2 Z" fill={darkMetal} />
            <path d="M21.2 13.8 L24 8.2 L26.8 13.8 L24 18 Z" fill={palette.trim} />
            <path d="M14.6 22.4 L33.4 22.4" stroke={palette.glow} strokeWidth="1.5" />
            <path d="M14.4 24 L11.4 34.2 L17 35.3 L19 27.2 M33.6 24 L36.6 34.2 L31 35.3 L29 27.2" fill={metal} />
            <path d="M18.2 27.5 L29.8 27.5" stroke={palette.edge} strokeWidth="1.1" />
            <path d="M24 19 L24 23" stroke={palette.glow} strokeWidth="1.1" />
            {isEpic && <path d="M18.4 10.4 Q15.1 6.1 18.8 3.4 M29.6 10.4 Q32.9 6.1 29.2 3.4" fill="none" stroke={palette.glow} strokeWidth="1.1" />}
            {isLegendary && <circle cx="24" cy="17.6" r="1.3" fill="#fff4c2" stroke="none" />}
          </g>
        )}
        {slot === 'armor' && (
          <g>
            <path d="M12.2 10.1 L20.1 7.8 L24 14 L27.9 7.8 L35.8 10.1 L40.7 21.2 L34.9 25.2 L34.9 40 L13.1 40 L13.1 25.2 L7.3 21.2 Z" fill={metal} />
            <path d="M20.1 8 L24 14 L27.9 8 L29.5 14.4 L24 18.3 L18.5 14.4 Z" fill={darkMetal} />
            <path d="M18 17.5 L30 17.5 L28.6 35.6 L24 38.1 L19.4 35.6 Z" fill={palette.core} stroke={palette.glow} strokeWidth="1.2" />
            <path d="M21 20.3 L27 20.3 L27.8 32.9 L24 35.1 L20.2 32.9 Z" fill={palette.edge} opacity="0.76" />
            <path d="M11 13.4 L6.7 20.4 L13.3 24.3 M37 13.4 L41.3 20.4 L34.7 24.3" fill={darkMetal} />
            <path d="M14.5 27.5 L18 27.5 M30 27.5 L33.5 27.5 M14.5 31.2 L18 31.2 M30 31.2 L33.5 31.2" stroke={palette.glow} strokeWidth="1" />
            <path d="M15.2 39.6 L12.4 42.1 L18.1 42.1 L20.2 39.6 M32.8 39.6 L35.6 42.1 L29.9 42.1 L27.8 39.6" fill={leather} />
            {isEpic && <path d="M10.1 19.2 Q5.5 17.4 4.5 13.8 M37.9 19.2 Q42.5 17.4 43.5 13.8" fill="none" stroke={palette.glow} strokeWidth="1.05" opacity="0.85" />}
            {isLegendary && <path d="M21.9 23.4 L24 21.2 L26.1 23.4 L24 25.6 Z" fill="#fff4c2" stroke="none" />}
          </g>
        )}
        {slot === 'boots' && (
          <g>
            <path d="M11.7 11.4 L23.7 9.4 L26.2 27.4 L35.7 30.5 Q40.3 32.2 39.1 37.3 L12.7 37.3 L12.7 27.2 Z" fill={leather} />
            <path d="M24.1 9.4 L31 11.1 L32.1 29.1 L27 31.1 L25.3 25 Z" fill={metal} />
            <path d="M13 25.7 L25.4 27.3 L25.2 31.3 L12.8 30 Z" fill={darkMetal} />
            <path d="M13 34.1 L38.6 34.1" stroke={palette.glow} strokeWidth="1.35" />
            <path d="M15.5 16.6 L25.4 18.2 M15.9 21.2 L25.9 22.8" stroke={palette.edge} strokeWidth="1.2" />
            <path d="M31 11.1 L36.6 13.3 L38.1 29.6 L33.1 30.2 Z" fill={leather} opacity="0.92" />
            <path d="M33.3 14.2 L35.4 28.3" stroke={palette.glow} strokeWidth="1" />
            <path d="M37 37.3 L39.9 39.1 L37.4 40.8 L14 40.8 L12.7 37.3 Z" fill={darkMetal} />
            {isEpic && <path d="M10.6 31.2 Q6.3 28.5 4.1 31.8 M37.4 31.2 Q41.7 28.5 43.9 31.8" fill="none" stroke={palette.glow} strokeWidth="1.05" opacity="0.75" />}
            {isLegendary && <circle cx="28.6" cy="19.2" r="1.25" fill="#fff4c2" stroke="none" />}
          </g>
        )}
      </g>
      {equipped && <path d="M12 39 Q24 45 36 39" fill="none" stroke={palette.glow} strokeWidth="0.9" opacity="0.7" />}
    </svg>
  );
};

/** 八大兵种原版圆形筛选项符号（严格对齐 bingzhong_607277_1.jpg 左下角兵种圆章） */
/** A larger weapon silhouette layered over a hero portrait when a weapon is worn. */
/** Small companion creatures rendered around the hero portrait. */
export const PetCompanionSvg: React.FC<{ id: PetId; size?: number }> = ({ id, size = 50 }) => {
  const colors: Record<PetId, { body: string; hi: string; dark: string }> = {
    azure_crane: { body: '#5bc4ef', hi: '#d9f5ff', dark: '#1d6494' },
    jade_turtle: { body: '#62c88a', hi: '#d7ffe5', dark: '#236c4b' },
    crimson_fox: { body: '#ed6a4c', hi: '#ffd3a7', dark: '#8f2d2c' },
    moon_rabbit: { body: '#d7e7ff', hi: '#ffffff', dark: '#8ca9d4' },
    golden_qilin: { body: '#f1bd55', hi: '#fff2b0', dark: '#9a5a17' },
    shadow_wolf: { body: '#ae8be5', hi: '#efe4ff', dark: '#4b337b' },
  };
  const c = colors[id];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ overflow: 'visible', filter: 'drop-shadow(0 3px 3px rgba(20, 8, 2, .6))' }}>
      <circle cx="32" cy="32" r="29" fill={c.dark} opacity=".25" />
      {id === 'azure_crane' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><path d="M15 39 Q25 17 43 24 Q50 27 46 39 Q35 34 26 43 Z" fill={c.body}/><path d="M34 25 Q41 11 51 17 Q45 25 37 29" fill={c.hi}/><circle cx="44" cy="22" r="2" fill="#1b130b"/><path d="M27 42 L22 52 M34 42 L39 51" stroke={c.hi}/></g>}
      {id === 'jade_turtle' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><ellipse cx="32" cy="36" rx="21" ry="15" fill={c.body}/><path d="M17 34 Q32 17 47 34 Q32 49 17 34 Z" fill={c.hi}/><path d="M32 20 L32 49 M19 34 L45 34" stroke={c.dark}/><circle cx="13" cy="37" r="5" fill={c.body}/><circle cx="51" cy="37" r="5" fill={c.body}/></g>}
      {id === 'crimson_fox' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><path d="M12 22 L19 9 L29 18 Q42 15 52 27 L46 49 L24 52 L13 42 Z" fill={c.body}/><path d="M19 11 L25 20 L15 22 Z M45 17 L49 27 L39 22 Z" fill={c.hi}/><circle cx="26" cy="29" r="2" fill="#1b130b"/><path d="M47 39 Q57 42 52 51 Q45 52 39 46" fill="none" stroke={c.hi}/></g>}
      {id === 'moon_rabbit' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><ellipse cx="34" cy="39" rx="16" ry="13" fill={c.body}/><path d="M24 27 L20 5 L29 20 M38 22 L47 5 L45 29" fill={c.hi}/><circle cx="40" cy="34" r="2" fill="#1b130b"/><circle cx="50" cy="47" r="6" fill={c.hi}/></g>}
      {id === 'golden_qilin' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><path d="M14 42 Q16 20 32 17 Q48 18 50 39 L43 49 L20 49 Z" fill={c.body}/><path d="M20 20 L15 8 L27 15 M42 19 L50 7 L51 21" fill={c.hi}/><path d="M28 17 L32 5 L37 18" fill={c.hi}/><circle cx="40" cy="29" r="2" fill="#1b130b"/><path d="M20 47 L16 56 M42 47 L47 56" stroke={c.hi}/></g>}
      {id === 'shadow_wolf' && <g stroke="#1b130b" strokeWidth="2" strokeLinejoin="round"><path d="M10 25 L22 10 L29 18 Q42 13 53 25 L46 48 L20 50 L11 40 Z" fill={c.body}/><path d="M22 11 L28 22 L14 21 Z M43 15 L50 26 L37 21 Z" fill={c.hi}/><circle cx="39" cy="29" r="2" fill="#1b130b"/><path d="M20 48 L16 57 M42 47 L47 56" stroke={c.hi}/></g>}
      <circle cx="48" cy="15" r="3" fill={c.hi} opacity=".9" />
    </svg>
  );
};

export const TroopClassGlyph: React.FC<{ category: BaseTroopCategory | 'all'; size?: number }> = ({
  category,
  size = 30,
}) => (
  <svg width={size} height={size} viewBox="0 0 36 36">
    <g fill="#f3dfc1" stroke="#1e1107" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {category === 'infantry' && <polygon points="9,26 25,8 29,12 13,29" />}
      {category === 'spear' && (
        <>
          <line x1="8" y1="28" x2="25" y2="11" stroke="#f3dfc1" strokeWidth="3" />
          <polygon points="22,10 30,6 26,14" />
        </>
      )}
      {category === 'shield' && (
        <>
          <rect x="10" y="7" width="16" height="22" rx="3" />
          <line x1="18" y1="10" x2="18" y2="26" stroke="#1e1107" strokeWidth="2" />
        </>
      )}
      {category === 'cavalry' && (
        <path d="M11,10 C11,24 25,24 25,10 L29,10 C29,29 7,29 7,10 Z" />
      )}
      {category === 'horsearcher' && (
        <>
          <path d="M11,9 Q26,18 11,27" fill="none" stroke="#f3dfc1" strokeWidth="2.8" />
          <line x1="9" y1="18" x2="28" y2="18" stroke="#f3dfc1" strokeWidth="2.6" />
          <polygon points="26,14 31,18 26,22" />
        </>
      )}
      {category === 'archer' && (
        <>
          <path d="M13,7 Q28,18 13,29" fill="none" stroke="#f3dfc1" strokeWidth="3" />
          <line x1="13" y1="7" x2="13" y2="29" stroke="#d6c29f" strokeWidth="1.4" />
        </>
      )}
      {category === 'mage' && (
        <path d="M11,25 C10,14 19,8 28,10 C26,19 20,26 11,25 Z" />
      )}
      {category === 'healer' && (
        <path d="M12,27 Q14,17 22,17 Q26,17 25,9 Q18,10 17,18 Q10,19 12,27 Z" />
      )}
      {category === 'all' && (
        <path d="M9,25 C9,13 27,13 27,25 L29,29 L23,29 L22,23 L14,23 L13,29 L7,29 Z" />
      )}
    </g>
  </svg>
);

/** 左下角原版大号圆形导航图标：掠夺 / 战役 / 列传 / 武将 */
export const HudActionIcon: React.FC<{ kind: 'plunder' | 'campaign' | 'lore' | 'heroes' | 'legion' | 'city' | 'world'; size?: number }> = ({
  kind,
  size = 44,
}) => (
  <svg width={size} height={size} viewBox="0 0 52 52">
    <circle cx="26" cy="26" r="23" fill="url(#hudBtnBg)" stroke="#4a280d" strokeWidth="3" />
    <circle cx="26" cy="26" r="20" fill="none" stroke="#f6d58e" strokeWidth="1.8" />
    {kind === 'plunder' && (
      <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
        <rect x="13" y="15" width="22" height="18" rx="2" fill="#f5e1b5" />
        <circle cx="27" cy="25" r="7.5" fill="#bae6fd" />
        <line x1="32" y1="30" x2="39" y2="37" stroke="#7c2d12" strokeWidth="4" strokeLinecap="round" />
      </g>
    )}
    {kind === 'campaign' && (
      <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
        <polygon points="15,13 31,16 29,33 15,30" fill="#fbbf24" />
        <polygon points="24,16 38,19 36,35 24,32" fill="#38bdf8" />
      </g>
    )}
    {kind === 'lore' && (
      <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
        <rect x="15" y="13" width="22" height="25" rx="3" fill="#d99b4e" />
        <line x1="20" y1="14" x2="20" y2="37" stroke="#5c3310" strokeWidth="2" />
        <line x1="26" y1="14" x2="26" y2="37" stroke="#5c3310" strokeWidth="2" />
        <line x1="32" y1="14" x2="32" y2="37" stroke="#5c3310" strokeWidth="2" />
      </g>
    )}
    {kind === 'heroes' && (
      <g stroke="#241306" strokeWidth="2.3" strokeLinejoin="round">
        <path d="M14,31 C14,15 38,15 38,31 L40,37 L33,37 L31,29 L21,29 L19,37 L12,37 Z" fill="#eab308" />
        <circle cx="26" cy="14" r="3.5" fill="#ef4444" />
      </g>
    )}
    {kind === 'legion' && (
      <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
        <polygon points="15,13 37,13 37,33 26,40 15,33" fill="#b91c1c" />
        <polygon points="18,16 34,16 34,31 26,36 18,31" fill="none" stroke="#fde047" strokeWidth="1.5" />
        <circle cx="26" cy="25" r="5" fill="#fde047" />
      </g>
    )}
    {(kind === 'city' || kind === 'world') && (
      <g stroke="#241306" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M11,25 L26,13 L41,25 Z" fill="#dc2626" />
        <rect x="15" y="25" width="22" height="13" fill="#eab308" />
        <path d="M22,38 L22,30 A4,4 0 0,1 30,30 L30,38 Z" fill="#451a03" />
      </g>
    )}
    <defs>
      <radialGradient id="hudBtnBg" cx="35%" cy="30%">
        <stop offset="0%" stopColor="#9e6b34" />
        <stop offset="100%" stopColor="#4a2b12" />
      </radialGradient>
    </defs>
  </svg>
);

/** 紫色升星石/魂石（严格复刻 688913_2.jpg 第五天 & 697960_1.jpg 觉醒界面紫晶图标） */
export const IconSoulStone: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <polygon
      points="16,3 27,10 25,24 16,29 7,24 5,10"
      fill="#a855f7"
      stroke="#1e1107"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <polygon points="16,5 24,11 16,16 8,11" fill="#e9d5ff" opacity="0.75" />
    <circle cx="16" cy="18" r="4" fill="none" stroke="#fae8ff" strokeWidth="1.6" />
  </svg>
);

/** 经验丹果盘（严格复刻 688913_2.jpg 第三天 & 688913_4.jpg 绿盘三红丹图标） */
export const IconExpPill: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <polygon points="16,4 29,16 16,28 3,16" fill="#15803d" stroke="#1e1107" strokeWidth="2.4" strokeLinejoin="round" />
    <circle cx="16" cy="12" r="4.2" fill="#ef4444" stroke="#1e1107" strokeWidth="1.8" />
    <circle cx="12" cy="19" r="4.2" fill="#dc2626" stroke="#1e1107" strokeWidth="1.8" />
    <circle cx="20" cy="19" r="4.2" fill="#f87171" stroke="#1e1107" strokeWidth="1.8" />
  </svg>
);

/** 黄金虎符（原版高级活动兑换信物） */
export const IconTigerTally: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <path
      d="M5,21 C5,12 12,8 21,9 L27,13 L26,22 L7,23 Z"
      fill="#f59e0b"
      stroke="#1e1107"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <circle cx="21" cy="14" r="2" fill="#1e1107" />
    <path d="M10,16 L17,16 M11,19 L19,19" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const EXTRACTED_STRATAGEM_URLS: Record<string, string> = {
  jiedongfeng: '/assets/ui/strat_jiedongfeng.png',
  meirenji: '/assets/ui/strat_meirenji.png',
  jijiangfa: '/assets/ui/strat_jijiangfa.png',
  huanbingzhiji: '/assets/ui/strat_huanbingzhiji.png',
};

/** 七大计略专属圆形手绘法术大图标（优先使用从 jilue_2.jpg / 692903_3.jpg 提取的原版真实徽章！） */
export const StratagemBadgeSvg: React.FC<{ id: string; size?: number }> = ({ id, size = 64 }) => {
  const realUrl = EXTRACTED_STRATAGEM_URLS[id];
  if (realUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          border: '3px solid #3a2312',
          boxShadow: 'inset 0 0 0 2px #b5843e, 0 4px 10px rgba(0,0,0,0.45)',
          overflow: 'hidden',
          background: '#241409',
          flexShrink: 0,
        }}
      >
        <img
          src={realUrl}
          alt={id}
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }
  return (
  <svg width={size} height={size} viewBox="0 0 68 68">
    <circle cx="34" cy="34" r="31" fill="#3a2312" stroke="#8a6230" strokeWidth="3.5" />
    <circle
      cx="34"
      cy="34"
      r="26"
      fill={
        id === 'jiedongfeng'
          ? '#1e3a8a'
          : id === 'meirenji'
          ? '#9d174d'
          : id === 'jijiangfa'
          ? '#92400e'
          : id === 'huatuoshenfang'
          ? '#14532d'
          : id === 'huanbingzhiji'
          ? '#334155'
          : id === 'jiangjijiuji'
          ? '#581c87'
          : '#0c4a6e'
      }
      stroke="#1e1107"
      strokeWidth="2.5"
    />
    {id === 'jiedongfeng' && (
      <g fill="none" stroke="#93c5fd" strokeWidth="3.5" strokeLinecap="round">
        <path d="M18,26 Q34,16 48,26 Q36,34 22,32" />
        <path d="M16,38 Q34,30 50,38 Q38,46 24,44" stroke="#e0f2fe" />
        <path d="M24,49 Q36,44 44,50" />
      </g>
    )}
    {id === 'meirenji' && (
      <g>
        <path
          d="M34,48 C20,38 17,28 20,22 C23,17 30,18 34,24 C38,18 45,17 48,22 C51,28 48,38 34,48 Z"
          fill="#f472b6"
          stroke="#1e1107"
          strokeWidth="2.4"
        />
        <circle cx="23" cy="19" r="3" fill="#fbcfe8" />
        <circle cx="46" cy="44" r="2.5" fill="#fbcfe8" />
      </g>
    )}
    {id === 'jijiangfa' && (
      <g stroke="#1e1107" strokeWidth="2.2">
        <circle cx="34" cy="26" r="8" fill="#fde047" />
        <path d="M22,47 C22,35 46,35 46,47 Z" fill="#f59e0b" />
        <path d="M18,32 L14,22 M50,32 L54,22 M34,14 L34,10" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
      </g>
    )}
    {id === 'huatuoshenfang' && (
      <g stroke="#1e1107" strokeWidth="2.4">
        <rect x="29" y="17" width="10" height="34" rx="3" fill="#4ade80" />
        <rect x="17" y="29" width="34" height="10" rx="3" fill="#4ade80" />
      </g>
    )}
    {id === 'huanbingzhiji' && (
      <g fill="none" stroke="#cbd5e1" strokeWidth="3.5">
        <rect x="19" y="24" width="14" height="20" rx="6" />
        <rect x="35" y="24" width="14" height="20" rx="6" />
        <line x1="28" y1="34" x2="40" y2="34" stroke="#fde047" strokeWidth="4" />
      </g>
    )}
    {id === 'jiangjijiuji' && (
      <g fill="none" stroke="#e9d5ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22,26 L44,26 L38,19" />
        <path d="M46,42 L24,42 L30,49" stroke="#f0abfc" />
      </g>
    )}
    {id === 'caochuanjiejian' && (
      <g stroke="#1e1107" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M16,40 L52,40 L46,49 L22,49 Z" fill="#d97706" />
        <line x1="25" y1="20" x2="28" y2="39" stroke="#e0f2fe" strokeWidth="2.8" />
        <line x1="34" y1="17" x2="34" y2="39" stroke="#e0f2fe" strokeWidth="2.8" />
        <line x1="43" y1="20" x2="40" y2="39" stroke="#e0f2fe" strokeWidth="2.8" />
      </g>
    )}
  </svg>
  );
};
