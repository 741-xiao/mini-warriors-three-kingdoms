import React from 'react';
import { HERO_TEMPLATES, QUALITY_META } from '../data/heroes';
import { CATEGORY_LABELS, TROOPS } from '../data/troops';

const FALLBACK_HERO_SPRITE = '/assets/heroes/custom/custom_knight_red.png';

interface HeroAvatarProps {
  heroId: string;
  size?: number;
  level?: number;
  troopId?: string;
  awakened?: boolean;
  selected?: boolean;
  deployed?: boolean;
  showName?: boolean;
  onClick?: () => void;
}

export function Portrait({ id }: { id: string }) {
  const hero = HERO_TEMPLATES[id];
  const [failedUrl, setFailedUrl] = React.useState<string>();
  if (!hero) return null;
  const activeUrl =
    hero.spriteUrl && hero.spriteUrl !== failedUrl ? hero.spriteUrl : FALLBACK_HERO_SPRITE;
  return (
    <img
      src={activeUrl}
      alt={hero.name}
      draggable={false}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        objectPosition: 'center bottom',
        filter: 'drop-shadow(0 2px 3px rgba(35, 18, 3, 0.58))',
      }}
      onError={() => {
        if (activeUrl !== FALLBACK_HERO_SPRITE) setFailedUrl(activeUrl);
      }}
    />
  );
}

export const HeroAvatar: React.FC<HeroAvatarProps> = ({
  heroId,
  size = 62,
  level,
  troopId,
  awakened,
  selected,
  deployed,
  showName = true,
  onClick,
}) => {
  const tpl = HERO_TEMPLATES[heroId];
  if (!tpl) return null;
  const effQual = awakened ? 'orange' : tpl.quality;
  const qMeta = QUALITY_META[effQual];
  const cat = CATEGORY_LABELS[tpl.category];
  const tr = troopId ? TROOPS[troopId] : null;
  const ringBg =
    effQual === 'orange'
      ? 'radial-gradient(circle at 50% 34%, #6a3d1c 0%, #3a1f0e 74%, #1f1108 100%)'
      : effQual === 'purple'
      ? 'radial-gradient(circle at 50% 34%, #52326e 0%, #2c1840 74%, #180d22 100%)'
      : effQual === 'blue'
      ? 'radial-gradient(circle at 50% 34%, #2b4c6e 0%, #172b42 74%, #0f1b29 100%)'
      : 'radial-gradient(circle at 50% 34%, #2d5a3c 0%, #183422 74%, #0f1f15 100%)';
  const bannerBg =
    effQual === 'orange'
      ? 'linear-gradient(180deg, rgba(178, 84, 22, 0.97), rgba(108, 44, 10, 0.99))'
      : effQual === 'purple'
      ? 'linear-gradient(180deg, rgba(112, 52, 160, 0.97), rgba(62, 26, 94, 0.99))'
      : effQual === 'blue'
      ? 'linear-gradient(180deg, rgba(38, 92, 148, 0.97), rgba(20, 52, 88, 0.99))'
      : 'linear-gradient(180deg, rgba(38, 112, 72, 0.97), rgba(20, 66, 42, 0.99))';

  return (
    <div
      onClick={onClick}
      style={{
        width: size + 16,
        cursor: onClick ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
        flexShrink: 0,
        paddingTop: 2,
      }}
    >
      {/* 圆形Q版头像底座（品质色光晕 + 卡通深墨外框） */}
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: ringBg,
          border: selected ? '3px solid #ffe45e' : `2.5px solid ${qMeta.border}`,
          boxShadow: selected
            ? '0 0 0 2px #2b160c, 0 0 14px rgba(255, 228, 94, 0.95)'
            : '0 0 0 2px #2b160c, inset 0 2px 6px rgba(255, 240, 200, 0.16), 0 4px 8px rgba(0,0,0,0.62)',
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 2,
        }}
      >
        <Portrait id={heroId} key={heroId} />
      </div>

      {/* 右侧兵种短标（粗黑描边白字，高对比） */}
      <div
        className="mw-stroke-text"
        style={{
          position: 'absolute',
          right: 0,
          top: size - 21,
          fontSize: 10,
          fontWeight: 800,
          padding: '1px 4px',
          lineHeight: '13px',
          borderRadius: 4,
          background: 'rgba(26, 16, 10, 0.88)',
          border: '1px solid rgba(232, 194, 107, 0.55)',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.65)',
          zIndex: 4,
        }}
      >
        {tr && tr.tier > 1 ? tr.name.slice(0, 2) : cat.short}
      </div>

      {/* 上阵标记：翡翠金边「阵」印 */}
      {deployed && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 1,
            top: 0,
            zIndex: 5,
            width: 18,
            height: 18,
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 10,
            fontWeight: 900,
            color: '#f7efd8',
            background: 'linear-gradient(180deg, #1e7a56, #114d35)',
            border: '1px solid rgba(232, 194, 107, 0.78)',
            boxShadow: '0 2px 5px rgba(0, 0, 0, 0.65)',
          }}
        >
          阵
        </span>
      )}

      {/* 底部品质横幅 + 等级小盾 */}
      {showName && (
        <div
          style={{
            marginTop: -7,
            display: 'flex',
            alignItems: 'center',
            background: bannerBg,
            border: `1.6px solid ${qMeta.border}`,
            boxShadow: '0 0 0 1px #2b160c, 0 2px 5px rgba(0,0,0,0.65)',
            borderRadius: 5,
            padding: '0 4px',
            height: 19,
            gap: 3,
            zIndex: 3,
          }}
        >
          {level !== undefined && (
            <span
              className="mw-stroke-text"
              style={{
                fontSize: 10,
                fontWeight: 800,
                background: 'rgba(18, 10, 5, 0.62)',
                borderRadius: 3,
                padding: '0 3px',
                lineHeight: '14px',
                color: '#ffe8a8',
              }}
            >
              {level}
            </span>
          )}
          <span className="mw-stroke-text" style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', lineHeight: '15px' }}>
            {tpl.name}
          </span>
        </div>
      )}
    </div>
  );
};
