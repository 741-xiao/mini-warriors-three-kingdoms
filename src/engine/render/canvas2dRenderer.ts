import { STRATAGEM_MAP } from '../../data/stratagems';
import { drawBattleAtmosphere, drawTerrain } from '../battleTerrain';
import { drawDistantSoldier, drawHeroUnit, drawSoldier, UnitAnimParams } from '../spriteRenderer';
import type { BattleUnit } from '../battleEngine';
import type { BattleRenderState, BattleVisualEffectView, IBattleRenderer } from './IBattleRenderer';

const HEX_RGB_CACHE = new Map<string, string>();

function hexToRgbTuple(hex: string): string {
  const cached = HEX_RGB_CACHE.get(hex);
  if (cached) return cached;
  let clean = hex.trim();
  if (clean.startsWith('#')) clean = clean.slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  const num = parseInt(clean, 16);
  const res = Number.isNaN(num)
    ? '212, 168, 72'
    : `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
  HEX_RGB_CACHE.set(hex, res);
  return res;
}

/**
 * High-performance Canvas2D battle renderer with zero per-unit allocations in the hot loop.
 */
export class Canvas2DBattleRenderer implements IBattleRenderer {
  private readonly renderBuf: BattleUnit[] = [];

  private readonly scratchAnimParams: UnitAnimParams = {
    timeSec: 0,
    phase: 0,
    isMoving: false,
    facingRight: true,
    hitFlashActive: false,
    meleeElapsed: 0,
    windupDur: 0.1,
    strikeDur: 0.06,
    recoverDur: 0.15,
  };

  private readonly scratchStatusFlags = {
    charmed: false,
    stunned: false,
    polymorphed: false,
    reflect: false,
    rangedImmune: false,
  };

  /** 国风分层次计略/技能法阵（柔光径向晕染 + 双层青铜八卦符文环 + 主题升腾灵气/火星/花瓣） */
  private drawGuofengZone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    kind: BattleVisualEffectView['kind'] | 'preview',
    alpha: number,
    elapsedSec: number,
    lifeProg: number
  ): void {
    const rgb = hexToRgbTuple(color);
    const ry = radius * 0.62;
    const rot = elapsedSec * (kind === 'wind' ? 1.5 : 0.42);
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);

    ctx.save();
    ctx.translate(x, y);

    // 1. 柔光径向能量晕染（中心柔和、边缘完全透明消散，拒绝扁平实心圆）
    ctx.save();
    ctx.scale(1, 0.62);
    const wash = ctx.createRadialGradient(0, 0, radius * 0.06, 0, 0, radius);
    wash.addColorStop(0, `rgba(${rgb}, ${(alpha * 0.28).toFixed(3)})`);
    wash.addColorStop(0.55, `rgba(${rgb}, ${(alpha * 0.14).toFixed(3)})`);
    wash.addColorStop(0.86, `rgba(${rgb}, ${(alpha * 0.05).toFixed(3)})`);
    wash.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // 2. 外层纤细双环（主色灵环 + 鎏金青铜内刻环）
    ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.72).toFixed(3)})`;
    ctx.lineWidth = kind === 'preview' ? 2.4 : 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.98, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(246, 214, 134, ${(alpha * 0.58).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([14, 9]);
    ctx.lineDashOffset = -elapsedSec * 22;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.89, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. 旋转八卦八方位刻度（Cardinal & Bagua Notches）
    ctx.strokeStyle = `rgba(255, 236, 178, ${(alpha * 0.78).toFixed(3)})`;
    ctx.lineWidth = 1.7;
    const innerR = radius * 0.84;
    const outerR = radius * 0.99;
    for (let k = 0; k < 8; k++) {
      const a = rot + (k * Math.PI) / 4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const isCardinal = (k & 1) === 0;
      const r0 = isCardinal ? innerR * 0.93 : innerR;
      ctx.beginPath();
      ctx.moveTo(ca * r0, sa * r0);
      ctx.lineTo(ca * outerR, sa * outerR);
      ctx.stroke();
    }

    // 4. 内层脉动光环
    const pulseR =
      kind === 'ring' || kind === 'slash'
        ? radius * (0.28 + lifeProg * 0.72)
        : radius * (0.42 + pulse * 0.24);
    ctx.strokeStyle = `rgba(${rgb}, ${(alpha * (0.48 - pulse * 0.16)).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    // 预览态中心准星印记
    if (kind === 'preview') {
      ctx.strokeStyle = `rgba(255, 240, 190, ${(alpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.moveTo(-20, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(20, 0);
      ctx.moveTo(0, -20);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 20);
      ctx.stroke();
    }
    ctx.restore();

    // 5. 按计略主题渲染专属空间光效与升腾微粒（零数组分配）
    if (kind === 'wind') {
      const spin = elapsedSec * 5.6;
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const a = spin + (k * Math.PI) / 2;
        const r = radius * (0.28 + k * 0.16);
        ctx.strokeStyle = `rgba(186, 232, 255, ${(alpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = 2.6 - k * 0.3;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.62, 0, a, a + 1.25);
        ctx.stroke();
      }
    } else if (kind === 'lightning') {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let k = 0; k < 3; k++) {
        const lx = (k - 1) * 42;
        const jag = Math.sin(elapsedSec * 28 + k * 2.1) * 10;
        // 外层青白雷光晕
        ctx.strokeStyle = `rgba(125, 211, 252, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(lx, -185);
        ctx.lineTo(lx - 14 + jag, -110);
        ctx.lineTo(lx + 12 - jag, -52);
        ctx.lineTo(lx, 0);
        ctx.stroke();
        // 内核白金电弧
        ctx.strokeStyle = `rgba(255, 253, 238, ${(alpha * 0.95).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    } else if (kind === 'hearts' || kind === 'heal' || kind === 'buff' || kind === 'reflect' || kind === 'arrows' || kind === 'root') {
      // 升腾灵气/花瓣/火星微粒（6 个确定性轨道，0 GC）
      const moteCount = 6;
      for (let k = 0; k < moteCount; k++) {
        const phase = (elapsedSec * 0.75 + k / moteCount) % 1;
        const angle = k * 1.0472 + elapsedSec * 0.6;
        const dist = radius * (0.25 + ((k * 37) % 10) * 0.055);
        const mx = Math.cos(angle) * dist;
        const my = Math.sin(angle) * dist * 0.62 - phase * 42;
        const mAlpha = alpha * Math.sin(phase * Math.PI) * 0.85;

        if (kind === 'hearts') {
          // 飘散桃花瓣
          ctx.fillStyle = `rgba(255, 168, 206, ${mAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(mx, my, 4.2, 2.2, angle + phase * 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'heal') {
          // 升腾翡翠金灵气光点
          ctx.fillStyle = `rgba(134, 239, 172, ${mAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(254, 249, 195, ${(mAlpha * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'buff') {
          // 战鼓赤金火星
          ctx.fillStyle = `rgba(253, 186, 116, ${mAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(mx, my, 2.2, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 符文灵尘
          ctx.fillStyle = `rgba(${rgb}, ${mAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 淡柔地面边界微光
    if (kind === 'root' || kind === 'reflect') {
      ctx.strokeStyle = `rgba(246, 214, 134, ${(alpha * 0.36).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  public render(
    state: BattleRenderState,
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ): void {
    const cam = state.camera;

    ctx.save();
    ctx.fillStyle = '#5a6a30';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(viewW / 2 + cam.shakeX, viewH / 2 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    drawTerrain(ctx, state.playerOnLeft);

    const clipX = viewW / (2 * cam.zoom) + 90;
    const clipY = viewH / (2 * cam.zoom) + 90;

    // 1. 地面残留箭矢（未命中或落地插在地面保留 2 秒淡出）
    for (let i = 0; i < state.groundArrows.length; i++) {
      const ga = state.groundArrows[i];
      if (Math.abs(ga.x - cam.x) >= clipX || Math.abs(ga.y - cam.y) >= clipY) continue;
      const alpha = ga.timer < 0.6 ? ga.timer / 0.6 : 1;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.translate(ga.x, ga.y);
      ctx.fillStyle = 'rgba(26, 18, 9, 0.28)';
      ctx.beginPath();
      ctx.ellipse(2, 1.5, 4.2, 1.6, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(ga.angle);
      ctx.strokeStyle = '#4a2c11';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-10, -2.8);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-10, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. 地面骑兵尘土粒子（暖金秋沙尘）
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      if (pt.kind !== 'dust') continue;
      if (Math.abs(pt.x - cam.x) >= clipX || Math.abs(pt.y - cam.y) >= clipY) continue;
      const alpha = (pt.timer / pt.maxTimer) * 0.36;
      ctx.fillStyle = `rgba(202, 178, 126, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 计略与技能国风法阵光效
    for (let i = 0; i < state.effects.length; i++) {
      const fx = state.effects[i];
      if (Math.abs(fx.x - cam.x) >= clipX + fx.radius || Math.abs(fx.y - cam.y) >= clipY + fx.radius) continue;
      const alpha = Math.min(1, fx.timer / Math.min(0.6, fx.maxTimer));
      const lifeProg = 1 - fx.timer / Math.max(0.001, fx.maxTimer);
      this.drawGuofengZone(ctx, fx.x, fx.y, fx.radius, fx.color, fx.kind, alpha, state.elapsedSec, lifeProg);
    }

    // 4. 每帧视锥裁剪 + 原地插入排序 Y-Sorting（对近乎有序的相邻帧为 O(N)，零闭包/临时数组分配）
    const buf = this.renderBuf;
    let renderCount = 0;
    const units = state.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.alive && Math.abs(u.x - cam.x) < clipX && Math.abs(u.y - cam.y) < clipY) {
        buf[renderCount++] = u;
      }
    }
    buf.length = renderCount;
    for (let i = 1; i < renderCount; i++) {
      const cur = buf[i];
      const curY = cur.y;
      const curUid = cur.uid;
      let j = i - 1;
      while (j >= 0) {
        const prev = buf[j];
        if (prev.y < curY || (prev.y === curY && prev.uid <= curUid)) break;
        buf[j + 1] = prev;
        j--;
      }
      buf[j + 1] = cur;
    }

    const animParams = this.scratchAnimParams;
    const statusFlags = this.scratchStatusFlags;
    animParams.timeSec = state.animClock;

    for (let i = 0; i < renderCount; i++) {
      const u = this.renderBuf[i];
      animParams.phase = u.phase;
      animParams.isMoving = u.isMoving;
      animParams.facingRight = u.facingRight;
      animParams.hitFlashActive = u.hitFlashTimer > 0;
      animParams.meleeElapsed = u.meleeElapsed;
      animParams.windupDur = u.windupDur;
      animParams.strikeDur = u.strikeDur;
      animParams.recoverDur = u.recoverDur;

      if (u.isHero) {
        statusFlags.charmed = u.charmTimer > 0;
        statusFlags.stunned = u.stunTimer > 0;
        statusFlags.polymorphed = u.polymorphTimer > 0;
        statusFlags.reflect = u.reflectTimer > 0;
        statusFlags.rangedImmune = u.rangedImmuneTimer > 0;

        drawHeroUnit(ctx, u.x, u.y, u.tpl, u.side, 1.0, animParams, statusFlags);

        // 经典 Q 版高可读武将血条（绿/红高对比填充 + 1px 深墨边框 + 高光条）
        const barW = 52;
        const barH = 6;
        const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
        const bx = u.x - barW / 2;
        const by = u.y - 66;
        ctx.fillStyle = 'rgba(16, 10, 5, 0.86)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
        const fillW = barW * hpRatio;
        ctx.fillStyle = u.side === 'player' ? '#22c55e' : '#ef4444';
        ctx.fillRect(bx, by, fillW, barH);
        ctx.fillStyle = u.side === 'player' ? 'rgba(187, 247, 208, 0.55)' : 'rgba(254, 202, 202, 0.45)';
        ctx.fillRect(bx, by, fillW, 2);
        ctx.strokeStyle = '#140c06';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);

        if (cam.zoom < 0.55) continue;
        // 武将名牌 + 品质星徽（清晰深描边，任意背景都一目了然）
        ctx.font = 'bold 12px "Noto Serif SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = 'rgba(16, 10, 5, 0.9)';
        const starColor =
          u.tpl.quality === 'orange'
            ? '#fbbf24'
            : u.tpl.quality === 'purple'
              ? '#c084fc'
              : u.tpl.quality === 'blue'
                ? '#60a5fa'
                : '#4ade80';
        const nameY = by - 5;
        ctx.strokeText(u.tpl.name, u.x + 5, nameY);
        ctx.fillStyle = u.side === 'player' ? '#fef9c3' : '#fecaca';
        ctx.fillText(u.tpl.name, u.x + 5, nameY);

        // 左侧迷你品质星徽
        const starX = u.x - ctx.measureText(u.tpl.name).width * 0.5 - 3;
        ctx.strokeText('★', starX, nameY);
        ctx.fillStyle = starColor;
        ctx.fillText('★', starX, nameY);
      } else if (cam.zoom < 0.65 && u.polymorphTimer <= 0 && !animParams.hitFlashActive) {
        drawDistantSoldier(ctx, u.x, u.y, u.troop.category, u.side, u.troop.tier, animParams);
      } else {
        drawSoldier(
          ctx,
          u.x,
          u.y,
          u.troop.category,
          u.side,
          u.troop.tier,
          u.polymorphTimer > 0,
          animParams
        );
      }
    }

    // 5. 程序化半月形挥砍刀光弧线（外层彩光 + 内核白金刃芒）
    for (let i = 0; i < state.slashArcs.length; i++) {
      const sa = state.slashArcs[i];
      if (Math.abs(sa.x - cam.x) >= clipX || Math.abs(sa.y - cam.y) >= clipY) continue;
      const p = 1 - sa.timer / sa.maxTimer;
      const alpha = Math.max(0, 1 - p * p);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sa.x, sa.y);
      if (!sa.facingRight) ctx.scale(-1, 1);
      ctx.rotate(-0.35 + p * 0.55);

      ctx.fillStyle = sa.color;
      ctx.beginPath();
      ctx.arc(0, 0, sa.radius, -Math.PI * 0.44, Math.PI * 0.44, false);
      ctx.arc(-4.8, 0, sa.radius * 0.78, Math.PI * 0.42, -Math.PI * 0.42, true);
      ctx.closePath();
      ctx.fill();
      if (sa.isHero) {
        ctx.strokeStyle = 'rgba(28, 16, 6, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // 内核冷白金锋刃高光
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = '#fffef2';
      ctx.beginPath();
      ctx.arc(0, 0, sa.radius * 0.98, -Math.PI * 0.36, Math.PI * 0.36, false);
      ctx.arc(-2.5, 0, sa.radius * 0.88, Math.PI * 0.34, -Math.PI * 0.34, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. 抛物线飞行箭矢与法球（双段渐隐发光拖尾，齐射更具史诗张力）
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (Math.abs(p.x - cam.x) >= clipX || Math.abs(p.y - cam.y) >= clipY) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.lineCap = 'round';

      if (p.kind === 'arrow' || p.kind === 'snipe') {
        const isSnipe = p.kind === 'snipe';
        const isPlayerArrow = p.side === 'player';
        // 第一段：鲜明抛物线破空气浪拖尾
        ctx.strokeStyle = isSnipe
          ? 'rgba(251, 146, 60, 0.48)'
          : isPlayerArrow
            ? 'rgba(186, 230, 253, 0.42)'
            : 'rgba(254, 215, 170, 0.40)';
        ctx.lineWidth = isSnipe ? 5.8 : 3.2;
        ctx.beginPath();
        ctx.moveTo(isSnipe ? -38 : -26, 0);
        ctx.lineTo(-4, 0);
        ctx.stroke();

        // 第二段：高亮近尾核心拖尾
        ctx.strokeStyle = isSnipe ? 'rgba(254, 240, 138, 0.92)' : 'rgba(255, 253, 244, 0.78)';
        ctx.lineWidth = isSnipe ? 2.6 : 1.5;
        ctx.beginPath();
        ctx.moveTo(isSnipe ? -24 : -16, 0);
        ctx.lineTo(2, 0);
        ctx.stroke();

        // 箭杆
        ctx.strokeStyle = isSnipe ? '#fde047' : '#3d220d';
        ctx.lineWidth = isSnipe ? 2.8 : 2.0;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();

        // 箭羽
        ctx.fillStyle = isSnipe ? '#fef08a' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(-8.5, -2.6);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-8.5, 2.6);
        ctx.closePath();
        ctx.fill();

        // 锋利箭簇
        ctx.fillStyle = isSnipe ? '#ef4444' : '#f1f5f9';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(4.5, -3.2);
        ctx.lineTo(5.8, 0);
        ctx.lineTo(4.5, 3.2);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'magic') {
        const isPlayer = p.side === 'player';
        // 双段法球拖尾
        ctx.strokeStyle = isPlayer ? 'rgba(96, 165, 250, 0.34)' : 'rgba(251, 146, 60, 0.36)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.strokeStyle = isPlayer ? 'rgba(191, 219, 254, 0.78)' : 'rgba(254, 215, 170, 0.8)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(2, 0);
        ctx.stroke();

        // 外光晕与法球核
        ctx.fillStyle = isPlayer ? '#60a5fa' : '#fb923c';
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.5, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffef5';
        ctx.beginPath();
        ctx.arc(1.8, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 治愈灵珠双段拖尾
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.34)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(220, 252, 231, 0.76)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(1, 0);
        ctx.stroke();

        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fefce8';
        ctx.beginPath();
        ctx.arc(1, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. 命中爆裂火花粒子
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      if (pt.kind !== 'spark') continue;
      if (Math.abs(pt.x - cam.x) >= clipX || Math.abs(pt.y - cam.y) >= clipY) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.timer / pt.maxTimer);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. 计略范围圈国风八卦预览
    if (state.selectedStratagemId && !state.finished) {
      const sdef = STRATAGEM_MAP[state.selectedStratagemId];
      if (sdef) {
        this.drawGuofengZone(
          ctx,
          state.hoverWorldX,
          state.hoverWorldY,
          sdef.radius,
          sdef.color,
          'preview',
          0.95,
          state.elapsedSec,
          0
        );
        ctx.save();
        ctx.font = 'bold 16px "Noto Serif SC", "KaiTi", "Microsoft YaHei", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(18, 12, 6, 0.84)';
        ctx.fillText(`点击释放【${sdef.name}】`, state.hoverWorldX + 1.5, state.hoverWorldY - 7.5);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = 'rgba(24, 16, 8, 0.78)';
        ctx.strokeText(`点击释放【${sdef.name}】`, state.hoverWorldX, state.hoverWorldY - 9);
        ctx.fillStyle = '#fff7d6';
        ctx.fillText(`点击释放【${sdef.name}】`, state.hoverWorldX, state.hoverWorldY - 9);
        ctx.restore();
      }
    }

    // 9. 抛物线弹跳飘字 & 放大暴击弹射字 & 经典技能释放横幅
    for (let i = 0; i < state.floatingTexts.length; i++) {
      const ft = state.floatingTexts[i];
      if (cam.zoom < 0.65 && !ft.isBanner && !ft.isCrit) continue;
      const lifeProg = 1 - ft.timer / ft.maxTimer;
      const alpha = ft.timer < 0.25 ? ft.timer / 0.25 : 1;
      const popScale = ft.isBanner
        ? lifeProg < 0.14
          ? 0.72 + (lifeProg / 0.14) * 0.38
          : lifeProg < 0.24
            ? 1.1 - ((lifeProg - 0.14) / 0.1) * 0.1
            : 1
        : ft.isCrit && lifeProg < 0.22
          ? 1 + (0.22 - lifeProg) * 1.75
          : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(ft.x, ft.y);
      if (popScale !== 1) ctx.scale(popScale, popScale);
      ctx.textAlign = 'center';
      ctx.font =
        ft.isBanner || ft.isCrit
          ? `bold ${ft.size}px "Noto Serif SC", "KaiTi", "Microsoft YaHei", serif`
          : `700 ${ft.size}px "Microsoft YaHei", sans-serif`;

      if (ft.isBanner) {
        // 经典三国技能横幅底带（深墨半透明锦带 + 鎏金边线 + 粗深描边，团战瞬间醒目）
        const tw = ctx.measureText(ft.text).width + 26;
        const th = ft.size + 12;
        ctx.fillStyle = 'rgba(20, 12, 6, 0.78)';
        ctx.strokeStyle = ft.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-tw * 0.5, -th * 0.68, tw, th, 6);
        ctx.fill();
        ctx.stroke();

        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(18, 10, 4, 0.92)';
        ctx.strokeText(ft.text, 0, 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 2);
      } else {
        // 利落暗影（替代浑浊粗黑边）
        ctx.fillStyle = 'rgba(16, 10, 5, 0.75)';
        ctx.fillText(ft.text, 1.4, 1.8);

        ctx.lineWidth = ft.isCrit ? 2.6 : 1.9;
        ctx.strokeStyle = 'rgba(20, 12, 6, 0.82)';
        ctx.strokeText(ft.text, 0, 0);

        ctx.fillStyle = ft.isCrit ? '#fde047' : ft.color;
        ctx.fillText(ft.text, 0, 0);

        // 暴击上方一丝暖金高光感
        if (ft.isCrit) {
          ctx.globalAlpha = Math.max(0, alpha * 0.45);
          ctx.fillStyle = '#fffef2';
          ctx.fillText(ft.text, 0, -0.7);
        }
      }
      ctx.restore();
    }

    // 10. 部队击溃朱红金石【破】字大印
    for (let i = 0; i < state.breakStamps.length; i++) {
      const bs = state.breakStamps[i];
      const prog = 1 - bs.timer / bs.maxTimer;
      const sc = prog < 0.18 ? 1.8 - prog * 4.2 : 1.04;
      const alpha = bs.timer < 0.35 ? bs.timer / 0.35 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(bs.x, bs.y);
      ctx.scale(sc, sc);
      ctx.rotate(-0.14);

      // 朱砂印章外框
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.85)';
      ctx.fillStyle = 'rgba(127, 29, 29, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-29, -29, 58, 58, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 44px "KaiTi", "STKaiti", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#991b1b';
      ctx.strokeText('破', 0, 1);
      ctx.fillStyle = '#fffbeb';
      ctx.fillText('破', 0, 1);
      ctx.restore();
    }

    // 10.5. 攻城烽火动态氛围层（城墙火光呼吸脉冲 + 随风飘飞火星余烬）
    drawBattleAtmosphere(ctx, state.elapsedSec);

    // 11. 武将大招宣纸墨边台词气泡
    for (let i = 0; i < state.speechBubbles.length; i++) {
      const sb = state.speechBubbles[i];
      const u = state.unitMap.get(sb.unitUid);
      if (!u || !u.alive) continue;
      const alpha = sb.timer < 0.25 ? sb.timer / 0.25 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(u.x, u.y - 72);
      ctx.font = 'bold 13px "Noto Serif SC", "Microsoft YaHei", serif';
      const tw = Math.max(90, ctx.measureText(sb.text).width + 24);
      const th = 28;
      ctx.fillStyle = '#fbf3df';
      ctx.strokeStyle = '#4a3218';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th / 2, tw, th, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5.5, th / 2 - 1);
      ctx.lineTo(0, th / 2 + 8);
      ctx.lineTo(5.5, th / 2 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2c1a0a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sb.text, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  public dispose(): void {
    this.renderBuf.length = 0;
  }
}
