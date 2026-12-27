/**
 * 轻量缓动函数与程序化新月刀光绘制工具
 * 供 DragonBones 运行时与精灵渲染器共享，零冗余依赖。
 */

export type SlashWeaponKind = 'sword' | 'spear' | 'axe';
export type SlashFaction = 'blue' | 'red';

/** 爆发指数缓出：用于近战劈砍（strike）瞬间加速到极致并急停 */
export function easeOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
}

/** 二次缓出：用于蓄力拉满与收招回正（recover） */
export function easeOutQuad(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const inv = 1 - t;
  return 1 - inv * inv;
}

const SLASH_PALETTES: Record<SlashFaction, { slashOuter: string; slashMid: string }> = {
  blue: {
    slashOuter: 'rgba(56, 189, 248, 0.85)',
    slashMid: 'rgba(186, 230, 253, 0.95)',
  },
  red: {
    slashOuter: 'rgba(251, 146, 60, 0.88)',
    slashMid: 'rgba(254, 215, 170, 0.96)',
  },
};

/**
 * 在武器挥砍弧线末端绘制程序化渐变新月刀光（Crescent Blade Slash Arc）
 */
export function drawCrescentSlashArc(
  ctx: CanvasRenderingContext2D,
  progress: number,
  weapon: SlashWeaponKind,
  faction: SlashFaction
): void {
  const p = progress < 0 ? 0 : progress > 1 ? 1 : progress;
  const alpha = p < 0.72 ? 1 : (1 - p) / 0.28;
  if (alpha <= 0.02) return;

  const pal = SLASH_PALETTES[faction];
  const sweep = easeOutExpo(p);

  ctx.save();
  ctx.globalAlpha = alpha;

  if (weapon === 'spear') {
    const thrustLen = 18 + sweep * 14;
    const grad = ctx.createLinearGradient(4, -5, thrustLen + 10, -5);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, pal.slashOuter);
    grad.addColorStop(1, '#ffffff');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(4, -9.5);
    ctx.quadraticCurveTo(thrustLen * 0.7, -8.5, thrustLen + 11, -5);
    ctx.quadraticCurveTo(thrustLen * 0.7, -1.5, 4, -0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(10, -6.5);
    ctx.lineTo(thrustLen + 9, -5);
    ctx.lineTo(10, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  const radius = weapon === 'axe' ? 23 : 20.5;
  const innerRadius = weapon === 'axe' ? 12.5 : 12;
  const startAngle = -1.65 + sweep * 0.35;
  const endAngle = -1.2 + 2.38 * sweep;

  if (endAngle > startAngle + 0.05) {
    ctx.fillStyle = pal.slashOuter;
    ctx.beginPath();
    ctx.arc(1, -5.5, radius, startAngle, endAngle, false);
    ctx.arc(-1.8, -5.5, innerRadius, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.slashMid;
    ctx.beginPath();
    ctx.arc(1.2, -5.5, radius - 1.2, startAngle + 0.12, endAngle, false);
    ctx.arc(-1.2, -5.5, innerRadius + 2.4, endAngle, startAngle + 0.12, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(1.2, -5.5, radius - 1.6, Math.max(startAngle, endAngle - 1.1), endAngle, false);
    ctx.stroke();
  }

  ctx.restore();
}
