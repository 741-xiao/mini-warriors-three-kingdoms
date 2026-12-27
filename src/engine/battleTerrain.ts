export const WORLD_W = 1800;
export const WORLD_H = 920;

const CACHE_PAD_X = 360;
const CACHE_PAD_Y = 260;
const SIEGE_BG_URL = '/assets/art/battlefield_siege.jpg';

let battlefieldCache: HTMLCanvasElement | undefined;
let siegeImg: HTMLImageElement | null = null;
let siegeImgLoaded = false;

function ensureSiegeImageLoaded() {
  if (siegeImg || typeof window === 'undefined') return;
  const img = new Image();
  img.onload = () => {
    siegeImgLoaded = true;
    battlefieldCache = undefined; // 触发下一帧用高清实景图重建离屏缓存
  };
  img.src = SIEGE_BG_URL;
  siegeImg = img;
}

/** 绘制精致丝绸将旗（青铜枪头 + 红缨 + 金边锦缎渐变 + 落地长投影） */
function drawWarBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  topColor: string,
  midColor: string,
  botColor: string,
  goldTrim: string
) {
  ctx.save();
  ctx.translate(x, y);

  // 1. 落地斜阳长投影
  ctx.fillStyle = 'rgba(20, 12, 6, 0.36)';
  ctx.beginPath();
  ctx.ellipse(18, 67, 28, 8, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 12, 6, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(38, 70);
  ctx.lineTo(42, 65);
  ctx.lineTo(3, 60);
  ctx.closePath();
  ctx.fill();

  // 2. 底座石墩
  ctx.fillStyle = '#685947';
  ctx.strokeStyle = '#24180e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 65, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. 紫檀漆木旗杆
  const poleGrad = ctx.createLinearGradient(-4, 0, 4, 0);
  poleGrad.addColorStop(0, '#6e4220');
  poleGrad.addColorStop(0.4, '#472811');
  poleGrad.addColorStop(1, '#261408');
  ctx.fillStyle = poleGrad;
  ctx.strokeStyle = '#1b0f06';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-3.6, -66, 7.2, 130);
  ctx.strokeRect(-3.6, -66, 7.2, 130);

  // 横梁与青铜套
  ctx.fillStyle = '#5a3518';
  ctx.fillRect(-27, -56, 54, 5.2);
  ctx.strokeRect(-27, -56, 54, 5.2);
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(-28, -56.5, 4.5, 6.2);
  ctx.fillRect(23.5, -56.5, 4.5, 6.2);

  // 4. 青铜枪头与红缨
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(-2, -64);
  ctx.quadraticCurveTo(-9, -56, -7, -46);
  ctx.lineTo(-1, -54);
  ctx.lineTo(1, -54);
  ctx.lineTo(7, -46);
  ctx.quadraticCurveTo(9, -56, 2, -64);
  ctx.closePath();
  ctx.fill();

  const spearGrad = ctx.createLinearGradient(-5, -84, 5, -64);
  spearGrad.addColorStop(0, '#fce7a2');
  spearGrad.addColorStop(0.5, '#c9973e');
  spearGrad.addColorStop(1, '#7a561d');
  ctx.fillStyle = spearGrad;
  ctx.strokeStyle = '#33220a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.lineTo(5.5, -70);
  ctx.lineTo(2.6, -64);
  ctx.lineTo(-2.6, -64);
  ctx.lineTo(-5.5, -70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 5. 锦缎旗面
  const silkGrad = ctx.createLinearGradient(-24, -52, 24, 48);
  silkGrad.addColorStop(0, topColor);
  silkGrad.addColorStop(0.45, midColor);
  silkGrad.addColorStop(1, botColor);

  ctx.fillStyle = silkGrad;
  ctx.strokeStyle = goldTrim;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-24, -51);
  ctx.lineTo(24, -51);
  ctx.lineTo(24, 34);
  ctx.lineTo(0, 52);
  ctx.lineTo(-24, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 244, 214, 0.09)';
  ctx.beginPath();
  ctx.moveTo(-14, -49);
  ctx.lineTo(-4, -49);
  ctx.lineTo(-6, 40);
  ctx.lineTo(-15, 34);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(252, 224, 140, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-19.5, -46.5);
  ctx.lineTo(19.5, -46.5);
  ctx.lineTo(19.5, 31);
  ctx.lineTo(0, 46);
  ctx.lineTo(-19.5, 31);
  ctx.closePath();
  ctx.stroke();

  // 6. 描金楷书旗字
  ctx.font = 'bold 22px "KaiTi", "STKaiti", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(28, 16, 6, 0.78)';
  ctx.strokeText(label[0], 0, -18);
  ctx.strokeText(label[1], 0, 14);
  ctx.fillStyle = '#fff5d1';
  ctx.fillText(label[0], 0, -18);
  ctx.fillText(label[1], 0, 14);

  ctx.restore();
}

/** 离屏缓存：将高清攻城烽火实景图与战场视觉可读性柔光/暗角融合成单张 0 FPS 开销底图 */
function getCachedBattlefieldCanvas(): HTMLCanvasElement {
  ensureSiegeImageLoaded();
  if (battlefieldCache) return battlefieldCache;

  const totalW = WORLD_W + CACHE_PAD_X * 2;
  const totalH = WORLD_H + CACHE_PAD_Y * 2;
  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  // 1. 暖褐古战场基底（图片加载前瞬时兜底 + 边缘平滑衔接）
  const baseGrad = ctx.createLinearGradient(0, 0, 0, totalH);
  baseGrad.addColorStop(0, '#3e2d24');
  baseGrad.addColorStop(0.5, '#6e5038');
  baseGrad.addColorStop(1, '#312119');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, totalW, totalH);

  // 2. 绘制用户提供的高清烽火攻城战场实景（Cover 等比满铺，令城门/箭楼与中央沙地自然对齐交战区）
  if (siegeImg && siegeImgLoaded) {
    const iw = siegeImg.naturalWidth || 1920;
    const ih = siegeImg.naturalHeight || 1080;
    const scale = Math.max(totalW / iw, totalH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (totalW - dw) * 0.5;
    // 略微下移展示顶部宏伟城楼与远山，同时把开阔沙地准确对准中央五路交战区
    const dy = (totalH - dh) * 0.42;
    ctx.drawImage(siegeImg, dx, dy, dw, dh);
  }

  ctx.save();
  ctx.translate(CACHE_PAD_X, CACHE_PAD_Y);

  // 3. 中央交战沙地柔光提亮层：降低杂色干扰，让红蓝军团、箭雨与技能法阵轮廓更清晰立体
  const arenaGlow = ctx.createRadialGradient(
    WORLD_W * 0.5,
    WORLD_H * 0.52,
    90,
    WORLD_W * 0.5,
    WORLD_H * 0.52,
    WORLD_W * 0.52
  );
  arenaGlow.addColorStop(0, 'rgba(255, 224, 168, 0.14)');
  arenaGlow.addColorStop(0.58, 'rgba(220, 174, 112, 0.06)');
  arenaGlow.addColorStop(1, 'rgba(26, 14, 8, 0.30)');
  ctx.fillStyle = arenaGlow;
  ctx.fillRect(-CACHE_PAD_X, -CACHE_PAD_Y, totalW, totalH);

  // 4. 电影级四周柔和暗角，把视觉焦点凝聚在千军交锋的中央沙场
  const topShade = ctx.createLinearGradient(0, -CACHE_PAD_Y, 0, 140);
  topShade.addColorStop(0, 'rgba(18, 10, 6, 0.52)');
  topShade.addColorStop(1, 'rgba(18, 10, 6, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(-CACHE_PAD_X, -CACHE_PAD_Y, totalW, CACHE_PAD_Y + 140);

  const botShade = ctx.createLinearGradient(0, WORLD_H - 90, 0, WORLD_H + CACHE_PAD_Y);
  botShade.addColorStop(0, 'rgba(18, 10, 6, 0)');
  botShade.addColorStop(1, 'rgba(18, 10, 6, 0.58)');
  ctx.fillStyle = botShade;
  ctx.fillRect(-CACHE_PAD_X, WORLD_H - 90, totalW, CACHE_PAD_Y + 90);

  ctx.restore();
  battlefieldCache = canvas;
  return canvas;
}

/** 轻量级零 GC 动态战火氛围层：城墙火光呼吸脉冲 + 随风飘散的火星余烬 */
export function drawBattleAtmosphere(ctx: CanvasRenderingContext2D, elapsedSec: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. 城墙与边角火堆微弱摇曳火光（4 处暖橙呼吸光晕）
  const flickA = 0.08 + 0.045 * Math.sin(elapsedSec * 5.2);
  const flickB = 0.07 + 0.04 * Math.sin(elapsedSec * 6.7 + 1.8);
  const fires: [number, number, number, number][] = [
    [1220, 95, 220, flickA],
    [1640, 150, 200, flickB],
    [220, 220, 175, flickB],
    [1540, 810, 190, flickA],
  ];
  for (let i = 0; i < fires.length; i++) {
    const [fx, fy, fr, fa] = fires[i];
    const g = ctx.createRadialGradient(fx, fy, 8, fx, fy, fr);
    g.addColorStop(0, `rgba(255, 168, 54, ${fa.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(235, 88, 22, ${(fa * 0.45).toFixed(3)})`);
    g.addColorStop(1, 'rgba(235, 88, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 28 颗确定性飘飞火星余烬（零数组分配，按时间周期循环上升飘移）
  for (let i = 0; i < 28; i++) {
    const seed = (i * 137.5) % 1;
    const speed = 26 + (i % 5) * 9;
    const life = ((elapsedSec * (0.14 + (i % 4) * 0.035) + seed) % 1);
    const baseX = ((i * 211 + 80) % (WORLD_W + 200)) - 100;
    const baseY = WORLD_H + 40 - life * (WORLD_H + 140);
    const driftX = Math.sin(elapsedSec * 1.4 + i * 1.7) * 34 + life * speed * 1.6;
    const ex = baseX + driftX;
    const ey = baseY;
    const alpha = Math.sin(life * Math.PI) * (0.45 + 0.35 * Math.sin(elapsedSec * 8 + i));
    if (alpha <= 0.03) continue;
    const r = 1.6 + (i % 3) * 0.85;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 232, 148, ${alpha.toFixed(2)})` : `rgba(255, 138, 42, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// 布阵与实战共用同一张高清烽火攻城地形，进攻和守城只需交换将旗。
export function drawTerrain(ctx: CanvasRenderingContext2D, playerOnLeft?: boolean) {
  ctx.fillStyle = '#251812';
  ctx.fillRect(-1600, -1000, WORLD_W + 3200, WORLD_H + 2000);
  ctx.drawImage(getCachedBattlefieldCanvas(), -CACHE_PAD_X, -CACHE_PAD_Y);
  if (playerOnLeft === undefined) return;
  drawWarBanner(
    ctx,
    playerOnLeft ? 130 : WORLD_W - 130,
    WORLD_H / 2,
    '我军',
    '#2a66ba',
    '#1b4b8f',
    '#123163',
    '#f2c45a'
  );
  drawWarBanner(
    ctx,
    playerOnLeft ? WORLD_W - 130 : 130,
    WORLD_H / 2,
    '敌军',
    '#c8362c',
    '#9e221b',
    '#6e1510',
    '#f2c45a'
  );
}
