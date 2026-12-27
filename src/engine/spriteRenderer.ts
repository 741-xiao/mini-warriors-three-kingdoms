import { BaseTroopCategory, HeroTemplate } from '../types/game';
import { HERO_LIST } from '../data/heroes';
import { drawCrescentSlashArc, easeOutExpo, easeOutQuad } from './math/easing';
export { easeOutExpo, easeOutQuad };

/**
 * 2D 精灵动画渲染器
 * - 全部 83 名武将：使用原作立绘（32 名）+ 用户提供的拆分透明立绘（51 名）
 * - 全部 8 类士兵：统一使用《小小军团：合战三国》原作兵种精灵（public/assets/ui/troop_*.png）
 * - 保留完整物理节奏动画：脚底阴影、阵营光环、奔跑颠簸、±5° 倾角、待机呼吸、三段式挥砍突进与半月刀光、60ms 受击闪白
 */

const heroImageCache: Record<string, HTMLImageElement> = {};
const heroImageLoaded: Record<string, boolean> = {};
const heroWhiteMaskCache: Record<string, HTMLCanvasElement> = {};

let preloaded = false;
let originalTroopsPreloaded = false;

interface OriginalTroopSpriteSet {
  player: HTMLCanvasElement;
  enemy: HTMLCanvasElement;
  white: HTMLCanvasElement;
  width: number;
  height: number;
}

const ORIGINAL_TROOP_URLS: Record<string, string> = {
  infantry_1: '/assets/ui/troop_infantry_1.png',
  infantry_2: '/assets/ui/troop_infantry_2.png',
  shield_1: '/assets/ui/troop_shield_1.png',
  shield_2: '/assets/ui/troop_shield_2.png',
  cavalry_1: '/assets/ui/troop_cavalry_1.png',
  cavalry_2: '/assets/ui/troop_cavalry_2.png',
  archer_1: '/assets/ui/troop_archer_1.png',
  archer_2: '/assets/ui/troop_archer_2.png',
};

const originalTroopCache: Record<string, OriginalTroopSpriteSet> = {};

/** 将全部 8 类兵种统一映射到《小小军团：合战三国》原作士兵精灵 */
export function getOriginalTroopKey(category: BaseTroopCategory, tier: number): string {
  const t = tier >= 2 ? 2 : 1;
  switch (category) {
    case 'infantry':
      return `infantry_${t}`;
    case 'shield':
      return `shield_${t}`;
    case 'spear':
      return `infantry_${t}`;
    case 'cavalry':
    case 'horsearcher':
      return `cavalry_${t}`;
    case 'archer':
    case 'mage':
    case 'healer':
      return `archer_${t}`;
  }
}

export function getOriginalTroopUrl(category: BaseTroopCategory, tier: number): string {
  return ORIGINAL_TROOP_URLS[getOriginalTroopKey(category, tier)];
}

/** 将原版士兵 PNG 去底边沙土噪点并生成我军(蓝)/敌军(红)/受击闪白三套离屏精灵 */
function buildOriginalTroopVariants(img: HTMLImageElement): OriginalTroopSpriteSet {
  const w = img.naturalWidth || 50;
  const h = img.naturalHeight || 42;
  const cropH = Math.max(16, h - 4);

  const clean = document.createElement('canvas');
  clean.width = w;
  clean.height = cropH;
  const cctx = clean.getContext('2d')!;
  cctx.drawImage(img, 0, 0, w, cropH, 0, 0, w, cropH);

  const imgData = cctx.getImageData(0, 0, w, cropH);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const a = d[i + 3];
    if (a < 24) {
      d[i + 3] = 0;
      continue;
    }
    const y = Math.floor(i / 4 / w);
    const isNearWhite = r > 224 && g > 218 && b > 194;
    const isBottomSand = y >= cropH - 5 && r > 165 && g > 148 && b > 110 && r - b < 68;
    if (isNearWhite || isBottomSand) {
      d[i + 3] = 0;
    }
  }
  cctx.putImageData(imgData, 0, 0);

  const makeFactionVariant = (side: 'player' | 'enemy'): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = cropH;
    const octx = out.getContext('2d')!;
    octx.drawImage(clean, 0, 0);
    const fd = octx.getImageData(0, 0, w, cropH);
    const p = fd.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 40) continue;
      const r = p[i];
      const g = p[i + 1];
      const b = p[i + 2];
      // 保留深黑描边、人脸肤色（高暖红黄）与银白刀刃高光，仅给铠甲/头盔叠加清晰阵营色
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isSkin = r > 150 && g > 95 && b > 65 && r - b > 35 && r - g > 15;
      const isBrightMetal = lum > 195 && Math.abs(r - b) < 28;
      if (lum < 34 || isSkin || isBrightMetal) continue;
      if (side === 'player') {
        p[i] = Math.max(0, Math.round(r * 0.72));
        p[i + 1] = Math.min(255, Math.round(g * 0.94 + 10));
        p[i + 2] = Math.min(255, Math.round(b * 1.32 + 34));
      } else {
        p[i] = Math.min(255, Math.round(r * 1.34 + 38));
        p[i + 1] = Math.max(0, Math.round(g * 0.68));
        p[i + 2] = Math.max(0, Math.round(b * 0.64));
      }
    }
    octx.putImageData(fd, 0, 0);
    return out;
  };

  return {
    player: makeFactionVariant('player'),
    enemy: makeFactionVariant('enemy'),
    white: createWhiteSilhouette(clean, w, cropH),
    width: w,
    height: cropH,
  };
}

export function preloadOriginalTroopSprites() {
  if (originalTroopsPreloaded || typeof window === 'undefined') return;
  originalTroopsPreloaded = true;
  for (const [key, url] of Object.entries(ORIGINAL_TROOP_URLS)) {
    const img = new Image();
    img.src = url;
    img.onload = () => {
      originalTroopCache[key] = buildOriginalTroopVariants(img);
      soldierFrames.clear();
    };
  }
}

/** 将任意带 Alpha 通道的图像/画布生成纯白受击剪影贴图（用于 60ms 受击闪白，零实时滤镜开销） */
function createWhiteSilhouette(src: HTMLCanvasElement | HTMLImageElement, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export function preloadHeroSprites() {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  preloadOriginalTroopSprites();
  const urlImageMap = new Map<string, HTMLImageElement>();
  const urlWhiteMap = new Map<string, HTMLCanvasElement>();
  const urlLoaded = new Set<string>();

  for (const h of HERO_LIST) {
    if (!h.spriteUrl) continue;
    const url = h.spriteUrl;
    const existing = urlImageMap.get(url);
    if (existing) {
      heroImageCache[h.id] = existing;
      if (urlLoaded.has(url)) {
        heroImageLoaded[h.id] = true;
        const wm = urlWhiteMap.get(url);
        if (wm) heroWhiteMaskCache[h.id] = wm;
      } else {
        existing.addEventListener('load', () => {
          heroImageLoaded[h.id] = true;
          const wm = urlWhiteMap.get(url);
          if (wm) heroWhiteMaskCache[h.id] = wm;
        });
      }
      continue;
    }

    const img = new Image();
    urlImageMap.set(url, img);
    heroImageCache[h.id] = img;
    img.onload = () => {
      urlLoaded.add(url);
      const wm = createWhiteSilhouette(img, img.naturalWidth || 180, img.naturalHeight || 180);
      urlWhiteMap.set(url, wm);
      heroImageLoaded[h.id] = true;
      heroWhiteMaskCache[h.id] = wm;
    };
    img.src = url;
  }
}

export function getLoadedHeroImage(heroId: string): HTMLImageElement | null {
  if (heroImageLoaded[heroId] && heroImageCache[heroId]) {
    return heroImageCache[heroId];
  }
  return null;
}

export interface UnitAnimParams {
  timeSec: number;
  phase: number; // 随机错峰相位 0..2π
  isMoving: boolean;
  facingRight: boolean;
  hitFlashActive: boolean; // 受击 60ms 纯白高亮
  // 三段式近战计时（0 表示未处于近战挥砍中）
  meleeElapsed: number; // 当前挥砍已进行秒数
  windupDur: number; // 前摇 0.08~0.12s
  strikeDur: number; // 爆发 0.05~0.08s
  recoverDur: number; // 后摇 0.15s
}

type SwingKind = 'cleave' | 'thrust' | 'bow' | 'cast';
type ArticulatedWeaponStyle = HeroTemplate['appearance']['weaponStyle'];

function getSwingKindForWeapon(weapon: ArticulatedWeaponStyle): SwingKind {
  if (weapon === 'spear') return 'thrust';
  if (weapon === 'bow') return 'bow';
  if (weapon === 'fan' || weapon === 'staff') return 'cast';
  return 'cleave';
}

function getSoldierWeaponStyle(category: BaseTroopCategory): ArticulatedWeaponStyle {
  switch (category) {
    case 'spear':
      return 'spear';
    case 'shield':
      return 'axe';
    case 'cavalry':
      return 'blade';
    case 'archer':
    case 'horsearcher':
      return 'bow';
    case 'mage':
      return 'fan';
    case 'healer':
      return 'staff';
    default:
      return 'sword';
  }
}

interface SkeletalPose {
  bobY: number;
  lungeX: number;
  legSwing: number;
  mountPitch: number;
  torsoLean: number;
  scaleX: number;
  scaleY: number;
  weaponArmRot: number;
  weaponThrustX: number;
  bowDraw: number;
  inMelee: boolean;
  slashAlpha: number;
  slashProgress: number;
}

function solveSkeletalPose(p: UnitAnimParams, swingKind: SwingKind = 'cleave'): SkeletalPose {
  const totalMelee = p.windupDur + p.strikeDur + p.recoverDur;
  const inMelee = p.meleeElapsed > 0 && p.meleeElapsed < totalMelee;

  let bobY = 0;
  let lungeX = 0;
  let legSwing = 0;
  let mountPitch = 0;
  let torsoLean = 0;
  let scaleX = 1;
  let scaleY = 1;
  let weaponArmRot = 0;
  let weaponThrustX = 0;
  let bowDraw = 0;
  let slashAlpha = 0;
  let slashProgress = 0;

  if (p.isMoving) {
    const runCycle = p.timeSec * 11.5 + p.phase;
    const sinRun = Math.sin(runCycle);
    const cosRun = Math.cos(runCycle);
    bobY = Math.abs(sinRun) * 3.5;
    legSwing = sinRun * 0.68;
    torsoLean = 0.055 + sinRun * 0.095;
    scaleY = 1 + Math.sin(runCycle * 2) * 0.036;
    scaleX = 1 - Math.sin(runCycle * 2) * 0.024;
    mountPitch = cosRun * 0.09;
    weaponArmRot = -0.18 + cosRun * 0.24;
  } else {
    const breath = Math.sin(p.timeSec * 3.4 + p.phase);
    scaleY = 1 + breath * 0.04;
    scaleX = 1 - breath * 0.024;
    torsoLean = breath * 0.022;
    weaponArmRot = -0.12 + breath * 0.1;
  }

  if (inMelee) {
    const t = p.meleeElapsed;
    if (t <= p.windupDur) {
      // 阶段 1：蓄力前摇（后仰、手臂高举/拉弦/收枪）
      const u = easeOutQuad(t / Math.max(0.001, p.windupDur));
      lungeX = -5.2 * u;
      torsoLean -= 0.22 * u;
      scaleY *= 1 + 0.06 * u;
      scaleX *= 1 - 0.03 * u;
      if (swingKind === 'cleave') {
        weaponArmRot = -0.18 - 1.38 * u;
      } else if (swingKind === 'thrust') {
        weaponArmRot = -0.16 * u;
        weaponThrustX = -6.5 * u;
      } else if (swingKind === 'bow') {
        weaponArmRot = -0.26 * u;
        bowDraw = u;
      } else {
        weaponArmRot = -0.15 - 1.15 * u;
      }
    } else if (t <= p.windupDur + p.strikeDur) {
      // 阶段 2：爆发下劈 / 突刺 / 放箭 / 挥扇（easeOutExpo 极速甩臂）
      const u = (t - p.windupDur) / Math.max(0.001, p.strikeDur);
      const e = easeOutExpo(u);
      lungeX = -5.2 + (swingKind === 'bow' ? 7.6 : 16.8) * e;
      torsoLean += -0.22 + (swingKind === 'bow' ? 0.28 : 0.48) * e;
      scaleX *= 1 + 0.11 * e;
      scaleY *= 1 - 0.07 * e;
      slashAlpha = Math.max(0, 1 - u * 0.28);
      slashProgress = e;
      if (swingKind === 'cleave') {
        weaponArmRot = -1.56 + 2.88 * e; // 165° 大幅度骨骼挥砍弧线
      } else if (swingKind === 'thrust') {
        weaponArmRot = -0.16 + 0.24 * e;
        weaponThrustX = -6.5 + 21.0 * e;
      } else if (swingKind === 'bow') {
        weaponArmRot = -0.26 + 0.42 * e;
        bowDraw = Math.max(0, 1 - e * 1.4);
      } else {
        weaponArmRot = -1.3 + 2.15 * e;
      }
    } else {
      // 阶段 3：弹性收招回位
      const u = (t - p.windupDur - p.strikeDur) / Math.max(0.001, p.recoverDur);
      const e = easeOutQuad(u);
      const rem = 1 - e;
      lungeX = (swingKind === 'bow' ? 2.4 : 11.6) * rem;
      torsoLean += (swingKind === 'bow' ? 0.06 : 0.26) * rem;
      scaleX *= 1 + 0.05 * rem;
      if (swingKind === 'cleave') {
        weaponArmRot = 1.32 * rem - 0.12 * e;
      } else if (swingKind === 'thrust') {
        weaponArmRot = 0.08 * rem - 0.1 * e;
        weaponThrustX = 14.5 * rem;
      } else if (swingKind === 'bow') {
        weaponArmRot = 0.16 * rem - 0.1 * e;
      } else {
        weaponArmRot = 0.85 * rem - 0.12 * e;
      }
      if (u < 0.38) {
        slashAlpha = (1 - u / 0.38) * 0.56;
        slashProgress = 1;
      }
    }
  }

  return {
    bobY,
    lungeX,
    legSwing,
    mountPitch,
    torsoLean,
    scaleX,
    scaleY,
    weaponArmRot,
    weaponThrustX,
    bowDraw,
    inMelee,
    slashAlpha,
    slashProgress,
  };
}

/** 步兵/骑兵脚部骨骼摆动（提升行军与冲锋步态活力） */
function drawArticulatedLegs(
  ctx: CanvasRenderingContext2D,
  legSwing: number,
  isMounted: boolean,
  side: 'player' | 'enemy',
  hit: boolean
) {
  ctx.save();
  ctx.lineCap = 'round';
  const color = hit ? '#ffffff' : isMounted ? (side === 'player' ? '#4a3525' : '#35221a') : (side === 'player' ? '#1e3a6e' : '#6e1e1c');
  if (isMounted) {
    const offsets = [-8.5, -3.5, 4.5, 9.5];
    for (let i = 0; i < offsets.length; i++) {
      const phase = i % 2 === 0 ? legSwing : -legSwing;
      ctx.save();
      ctx.translate(offsets[i], -6.5);
      ctx.rotate(phase * 0.85);
      ctx.strokeStyle = hit ? '#ffffff' : '#1b1109';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 7.2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.translate(sign * 3.2, -5.5);
      ctx.rotate(sign * legSwing * 0.9);
      ctx.strokeStyle = hit ? '#ffffff' : '#1b1109';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 6.2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 独立肩关节枢轴武器手臂骨骼（粗墨线 Q 版手绘风格，全兵种与武将通用） */
function drawArticulatedWeaponBone(
  ctx: CanvasRenderingContext2D,
  weapon: ArticulatedWeaponStyle,
  side: 'player' | 'enemy',
  hit: boolean,
  isHero: boolean,
  bowDraw: number
) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const ink = hit ? '#ffffff' : '#1c1008';
  const sleeve = hit ? '#ffffff' : side === 'player' ? '#2563eb' : '#dc2626';
  const skin = hit ? '#ffffff' : '#f3c19d';
  const wood = hit ? '#ffffff' : '#7c4d27';
  const steel = hit ? '#ffffff' : '#e2e8f0';
  const steelShade = hit ? '#ffffff' : '#94a3b8';
  const gold = hit ? '#ffffff' : '#f5b832';

  // 小圆肩袖 + 握持拳头（枢轴位于 (0,0)）
  ctx.fillStyle = sleeve;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(2.5, 0, 4.2, 3.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(6.5, 0.5, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.translate(6.8, 0.2);

  if (weapon === 'spear' || weapon === 'halberd') {
    const len = isHero ? 28 : 22;
    // 长杆。握拳已经位于手臂末端，枪杆只向身体内侧回收很短一段。
    // 原先从 -10 开始会让枪杆从躯干中心穿出，尤其是宽幅武将立绘。
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 红缨
    if (!hit) {
      ctx.fillStyle = side === 'player' ? '#ef4444' : '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(len - 3, 2.2, 3.4, 2.1, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 亮银枪尖 / 方天月牙戟
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(len - 1, -3.4);
    ctx.lineTo(len + (isHero ? 11 : 8), 0);
    ctx.lineTo(len - 1, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (weapon === 'halberd') {
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.moveTo(len - 3, -2);
      ctx.quadraticCurveTo(len + 2, -10, len + 7, -4);
      ctx.quadraticCurveTo(len + 1, -4, len - 3, -2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (weapon === 'blade' || weapon === 'sword') {
    const len = isHero ? 23 : 17;
    // 刀柄与金护手
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.fillRect(0.5, -4, 2.8, 8);
    ctx.strokeRect(0.5, -4, 2.8, 8);

    // 宽背大刀 / 亮银长剑
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    if (weapon === 'blade') {
      ctx.moveTo(3, -2.2);
      ctx.quadraticCurveTo(len * 0.72, -5.5, len + 2, -1.5);
      ctx.lineTo(len - 2, 3.8);
      ctx.lineTo(3, 2.2);
    } else {
      ctx.moveTo(3, -2.5);
      ctx.lineTo(len, -1.6);
      ctx.lineTo(len + 4, 0);
      ctx.lineTo(len, 1.6);
      ctx.lineTo(3, 2.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = steelShade;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(5, 0.8);
    ctx.lineTo(len - 2, 0.8);
    ctx.stroke();
  } else if (weapon === 'axe' || weapon === 'shield') {
    const len = isHero ? 21 : 15;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 战斧重刃
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(len - 5, -2);
    ctx.quadraticCurveTo(len + 1, -10.5, len + 5, -3);
    ctx.lineTo(len + 4, 4.5);
    ctx.quadraticCurveTo(len - 1, 7, len - 5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'bow') {
    const bowR = isHero ? 12 : 9.5;
    // 反曲木弓臂
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(1, 0, bowR, -Math.PI * 0.44, Math.PI * 0.44, false);
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 弓弦（拉弦形变）
    const pullX = 2.5 - bowDraw * 6.5;
    ctx.strokeStyle = hit ? '#ffffff' : '#fef3c7';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(1 + Math.cos(-Math.PI * 0.44) * bowR, Math.sin(-Math.PI * 0.44) * bowR);
    ctx.lineTo(pullX, 0);
    ctx.lineTo(1 + Math.cos(Math.PI * 0.44) * bowR, Math.sin(Math.PI * 0.44) * bowR);
    ctx.stroke();

    // 搭弦箭矢
    if (bowDraw > 0.12) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pullX, 0);
      ctx.lineTo(bowR + 6, 0);
      ctx.stroke();
    }
  } else if (weapon === 'fan') {
    // 军师羽扇
    ctx.fillStyle = hit ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, isHero ? 15 : 11.5, -0.68, 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!hit) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      for (const a of [-0.35, -0.08, 0.2]) {
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(Math.cos(a) * (isHero ? 13 : 10), Math.sin(a) * (isHero ? 13 : 10));
        ctx.stroke();
      }
    }
  } else {
    // 医官/术士法杖（青玉灵珠顶）
    const len = isHero ? 24 : 18;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = hit ? '#ffffff' : '#34d399';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(len + 2, 0, isHero ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** 绘制近战爆发期程序化半月刀光 / 长枪突刺光束 / 术士挥扇灵弧 */
function drawCrescentSlashAtPivot(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  progress: number,
  radius: number,
  side: 'player' | 'enemy',
  isHero: boolean,
  swingKind: SwingKind = 'cleave'
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha * (isHero ? 0.94 : 0.82));

  if (swingKind === 'thrust') {
    // 长枪破甲突刺银光锥
    const len = radius * (1.25 + progress * 0.55);
    ctx.fillStyle = isHero ? '#fef08a' : side === 'player' ? '#e0f2fe' : '#fecaca';
    ctx.beginPath();
    ctx.moveTo(-2, -3.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(-2, 3.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(4, -1.6);
    ctx.lineTo(len * 0.96, 0);
    ctx.lineTo(4, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (swingKind === 'bow') {
    ctx.restore();
    return;
  }

  ctx.rotate(-0.48 + progress * 0.62);

  ctx.fillStyle =
    swingKind === 'cast'
      ? side === 'player'
        ? '#67e8f9'
        : '#f0abfc'
      : isHero
        ? side === 'player'
          ? '#e0f2fe'
          : '#fef08a'
        : '#f8fafc';
  ctx.beginPath();
  ctx.arc(4, -2, radius, -Math.PI * 0.48, Math.PI * 0.46, false);
  ctx.arc(0, -2, radius * 0.72, Math.PI * 0.43, -Math.PI * 0.45, true);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(5, -2, radius * 0.94, -Math.PI * 0.36, Math.PI * 0.34, false);
  ctx.arc(2.5, -2, radius * 0.8, Math.PI * 0.31, -Math.PI * 0.33, true);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * 绘制单个士兵（全部兵种统一使用《小小军团：合战三国》原作兵种精灵 + 独立骨骼步态与挥动武器臂）
 */
export function drawSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  category: BaseTroopCategory,
  side: 'player' | 'enemy',
  tier: number,
  polymorphed: boolean,
  anim: UnitAnimParams
) {
  if (!originalTroopsPreloaded) preloadOriginalTroopSprites();

  const swingKind = getSwingKindForWeapon(getSoldierWeaponStyle(category));
  const pose = solveSkeletalPose(anim, swingKind);
  const isMounted = category === 'cavalry' || category === 'horsearcher';
  const dir = anim.facingRight ? 1 : -1;
  const shadowScale = Math.max(0.78, 1 - pose.bobY * 0.04);

  // 脚底接触影 + 阵营识别微弧
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(
    x + pose.lungeX * dir * 0.6,
    y + 2.2,
    (isMounted ? 12.2 : 8.8) * shadowScale,
    (isMounted ? 4.4 : 3.3) * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (polymorphed) {
    ctx.save();
    ctx.translate(x, y - pose.bobY);
    ctx.rotate(pose.torsoLean);
    ctx.fillStyle = anim.hitFlashActive ? '#ffffff' : '#d9b566';
    ctx.strokeStyle = '#3b240c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -21, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.strokeStyle = side === 'player' ? 'rgba(59, 130, 246, 0.72)' : 'rgba(239, 68, 68, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(
    x + pose.lungeX * dir * 0.6,
    y + 2.2,
    (isMounted ? 11.4 : 8.0) * shadowScale,
    (isMounted ? 3.9 : 2.8) * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.stroke();

  const origKey = getOriginalTroopKey(category, tier);
  const origSet = originalTroopCache[origKey];
  if (!origSet) return;

  ctx.save();
  ctx.translate(x + pose.lungeX * dir, y - pose.bobY);
  if (!anim.facingRight) ctx.scale(-1, 1);

  // 1. 下肢/马腿骨骼摆动层（行军与冲锋时明显抬腿交替）
  if (anim.isMoving || pose.inMelee) {
    drawArticulatedLegs(ctx, pose.legSwing, isMounted, side, anim.hitFlashActive);
  }

  // 2. 躯干骨骼层（原作 Q 版精灵主体）
  ctx.save();
  ctx.rotate(pose.torsoLean + (isMounted ? pose.mountPitch * 0.65 : 0));
  ctx.scale(pose.scaleX, pose.scaleY);

  const targetH = (isMounted ? 36 : 30) + Math.min(2, tier - 1) * 1.8;
  const targetW = targetH * (origSet.width / Math.max(1, origSet.height));
  const sprite = anim.hitFlashActive ? origSet.white : side === 'player' ? origSet.player : origSet.enemy;
  ctx.drawImage(sprite, -targetW * 0.5, -targetH + 3, targetW, targetH);

  ctx.restore(); // end Torso
  ctx.restore(); // end Root
}

/**
 * 绘制武将（独立阴影 + 阵营光环 + 原作透明立绘 + 专属肩枢轴武器骨骼挥动 + 半月刀光 + 60ms 闪白）
 */
function drawHeroWeaponMotion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tpl: HeroTemplate,
  side: 'player' | 'enemy',
  scale: number,
  anim: UnitAnimParams,
  pose: SkeletalPose
) {
  if (!pose.inMelee || pose.slashProgress <= 0) return;
  const style = tpl.appearance.weaponStyle;
  if (style === 'bow') return;

  const dir = anim.facingRight ? 1 : -1;
  const weaponKind: 'sword' | 'spear' | 'axe' =
    style === 'spear' ? 'spear' : style === 'axe' || style === 'halberd' || style === 'shield' ? 'axe' : 'sword';
  const faction = side === 'player' ? 'blue' : 'red';
  const total = anim.windupDur + anim.strikeDur + anim.recoverDur;
  const t = Math.max(0, Math.min(total, anim.meleeElapsed));
  const strikeStart = anim.windupDur;
  const strikeEnd = strikeStart + anim.strikeDur;
  const strikePulse = t >= strikeStart && t <= strikeEnd ? 1 - Math.abs((t - strikeStart) / Math.max(0.001, anim.strikeDur) - 0.5) * 2 : 0;

  ctx.save();
  ctx.translate(x + pose.lungeX * dir, y - pose.bobY);
  if (!anim.facingRight) ctx.scale(-1, 1);
  ctx.rotate(pose.torsoLean);

  // Motion ghosts make the wind-up and recovery readable at a glance.
  const ghostCount = t < strikeStart ? 2 : t <= strikeEnd ? 1 : 2;
  for (let ghost = ghostCount; ghost >= 0; ghost--) {
    const ghostOffset = (ghost - ghostCount) * 0.14;
    const ghostAlpha = ghost === 0 ? 1 : 0.12 * (ghostCount - ghost + 1);
    const armAngle = pose.weaponArmRot + ghostOffset;
    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    ctx.translate(8 * scale, -27 * scale);
    ctx.rotate(armAngle);

    // Shoulder, forearm and grip give the raster hero a grounded joint chain.
    ctx.strokeStyle = side === 'player' ? '#d6e8f7' : '#f4c7a1';
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2 * scale, 3 * scale);
    ctx.lineTo(8 * scale, 10 * scale);
    ctx.stroke();
    ctx.strokeStyle = '#5b321b';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(6 * scale, 9 * scale);
    ctx.lineTo(8 * scale, 20 * scale);
    ctx.stroke();

    const bladeColor = tpl.quality === 'orange' ? '#ffd27a' : tpl.quality === 'purple' ? '#d9b8ff' : '#d7efff';
    const edgeColor = side === 'player' ? '#67e8f9' : '#fb923c';
    ctx.strokeStyle = '#21150d';
    ctx.lineWidth = 2.6 * scale;
    ctx.fillStyle = bladeColor;
    ctx.beginPath();
    if (weaponKind === 'spear') {
      ctx.moveTo(7 * scale, 20 * scale);
      ctx.lineTo(11 * scale, -23 * scale);
      ctx.lineTo(15 * scale, -29 * scale);
      ctx.lineTo(16 * scale, -18 * scale);
      ctx.lineTo(11 * scale, 21 * scale);
    } else if (weaponKind === 'axe') {
      ctx.moveTo(8 * scale, 20 * scale);
      ctx.lineTo(10 * scale, -20 * scale);
      ctx.lineTo(20 * scale, -26 * scale);
      ctx.lineTo(19 * scale, -10 * scale);
      ctx.lineTo(12 * scale, -5 * scale);
      ctx.lineTo(11 * scale, 20 * scale);
    } else {
      ctx.moveTo(7 * scale, 20 * scale);
      ctx.lineTo(10 * scale, -25 * scale);
      ctx.lineTo(15 * scale, -30 * scale);
      ctx.lineTo(16 * scale, -16 * scale);
      ctx.lineTo(11 * scale, 20 * scale);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(12 * scale, 14 * scale);
    ctx.lineTo(14 * scale, -22 * scale);
    ctx.stroke();
    ctx.restore();
  }

  if (pose.slashAlpha > 0.02 && weaponKind !== 'spear') {
    ctx.save();
    ctx.translate((pose.weaponThrustX + strikePulse * 4) * dir, -27 * scale);
    ctx.globalAlpha = pose.slashAlpha * (0.72 + strikePulse * 0.28);
    drawCrescentSlashArc(ctx, pose.slashProgress, weaponKind, faction);
    ctx.restore();
  }
  ctx.restore();
}

export function drawHeroUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tpl: HeroTemplate,
  side: 'player' | 'enemy',
  scale: number,
  anim: UnitAnimParams,
  statusFlags?: { charmed?: boolean; stunned?: boolean; polymorphed?: boolean; reflect?: boolean; rangedImmune?: boolean }
) {
  if (!preloaded) preloadHeroSprites();

  const swingKind = getSwingKindForWeapon(tpl.appearance.weaponStyle);
  const pose = solveSkeletalPose(anim, swingKind);
  const dir = anim.facingRight ? 1 : -1;
  const shadowScale = Math.max(0.78, 1 - pose.bobY * 0.036);

  const groundX = x + pose.lungeX * dir * 0.65;
  const haloPulse = 0.5 + 0.5 * Math.sin(anim.timeSec * 3.6 + anim.phase);
  const qualityRingColor =
    tpl.quality === 'orange'
      ? '#fbbf24'
      : tpl.quality === 'purple'
        ? '#c084fc'
        : tpl.quality === 'blue'
          ? '#60a5fa'
          : '#4ade80';

  // 柔和深色落地接触影
  ctx.fillStyle = 'rgba(20, 13, 6, 0.36)';
  ctx.beginPath();
  ctx.ellipse(groundX + 1.5 * scale, y + 4 * scale, 21 * scale * shadowScale, 8.2 * scale * shadowScale, 0.05, 0, Math.PI * 2);
  ctx.fill();

  // 阵营主光环
  ctx.fillStyle = side === 'player' ? 'rgba(37, 99, 235, 0.24)' : 'rgba(220, 38, 38, 0.24)';
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(groundX, y + 2.8 * scale, 22.5 * scale, 8.8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = side === 'player' ? '#60a5fa' : '#f87171';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // 内层武将品质呼吸光环
  ctx.strokeStyle = qualityRingColor;
  ctx.globalAlpha = 0.55 + haloPulse * 0.35;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(groundX, y + 2.8 * scale, (16.5 + haloPulse * 1.4) * scale, (6.4 + haloPulse * 0.5) * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (statusFlags?.polymorphed) {
    ctx.save();
    ctx.translate(x, y - pose.bobY);
    ctx.rotate(pose.torsoLean);
    ctx.fillStyle = anim.hitFlashActive ? '#ffffff' : '#e5c16c';
    ctx.strokeStyle = '#3b240c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -34 * scale);
    ctx.lineTo(-11 * scale, 0);
    ctx.lineTo(11 * scale, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -38 * scale, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hit = anim.hitFlashActive;
  const img = getLoadedHeroImage(tpl.id);

  if (img) {
    ctx.save();
    ctx.translate(x + pose.lungeX * dir, y - pose.bobY);
    if (!anim.facingRight) ctx.scale(-1, 1);

    // 武将躯干骨骼
    ctx.rotate(pose.torsoLean + (tpl.appearance.mounted ? pose.mountPitch * 0.55 : 0));
    ctx.scale(pose.scaleX, pose.scaleY);

    const targetH = (tpl.appearance.mounted ? 64 : 56) * scale;
    const aspect = img.width / Math.max(1, img.height);
    const targetW = targetH * aspect;
    const drawSource = hit && heroWhiteMaskCache[tpl.id] ? heroWhiteMaskCache[tpl.id] : img;
    ctx.drawImage(drawSource, -targetW * 0.5, -targetH + 6 * scale, targetW, targetH);

    ctx.restore();
  }

  drawHeroWeaponMotion(ctx, x, y, tpl, side, scale, anim, pose);

  // 状态提示标记
  if (statusFlags && (statusFlags.charmed || statusFlags.stunned || statusFlags.reflect || statusFlags.rangedImmune)) {
    ctx.save();
    ctx.translate(x, y);
    if (statusFlags.charmed) {
      ctx.font = `bold ${Math.round(13 * scale)}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)';
      ctx.strokeText('魅惑', 0, -64 * scale);
      ctx.fillStyle = '#ff66b2';
      ctx.fillText('魅惑', 0, -64 * scale);
    } else if (statusFlags.stunned) {
      ctx.font = `bold ${Math.round(13 * scale)}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)';
      ctx.strokeText('眩晕', 0, -64 * scale);
      ctx.fillStyle = '#fde047';
      ctx.fillText('眩晕', 0, -64 * scale);
    }
    if (statusFlags.reflect) {
      ctx.strokeStyle = 'rgba(186, 104, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -22 * scale, 24 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (statusFlags.rangedImmune) {
      ctx.strokeStyle = 'rgba(72, 198, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, -22 * scale, 27 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// 全景下单兵 LOD 离屏帧缓存（12 帧丝滑骨骼挥动，限制容量以控制内存）
const frameCount = 12;
const CELL_W = 88;
const CELL_H = 74;
const CELL_CX = 44;
const CELL_CY = 58;
const soldierFrames = new Map<string, HTMLCanvasElement>();

export function drawDistantSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  category: BaseTroopCategory,
  side: 'player' | 'enemy',
  tier: number,
  anim: UnitAnimParams
) {
  if (!originalTroopsPreloaded) preloadOriginalTroopSprites();
  const origKey = getOriginalTroopKey(category, tier);
  if (!originalTroopCache[origKey]) return;

  const attacking = anim.meleeElapsed > 0;
  const duration = anim.windupDur + anim.strikeDur + anim.recoverDur;
  const action = attacking ? 'attack' : anim.isMoving ? 'run' : 'idle';
  const cycle = (anim.timeSec * (anim.isMoving ? 11.5 : 3.4) + anim.phase) / (2 * Math.PI);
  const frame = attacking
    ? Math.min(frameCount - 1, Math.floor((anim.meleeElapsed / duration) * frameCount))
    : Math.floor(cycle * frameCount) % frameCount;
  const key = `${category}_${side}_${tier}_${action}_${attacking ? duration : 0}`;
  let sheet = soldierFrames.get(key);
  if (!sheet) {
    const canvas = document.createElement('canvas');
    canvas.width = CELL_W * frameCount;
    canvas.height = CELL_H;
    const offscreen = canvas.getContext('2d')!;
    for (let i = 0; i < frameCount; i++) {
      const position = i / frameCount;
      const timeSec = (position * (2 * Math.PI)) / (anim.isMoving ? 11.5 : 3.4);
      drawSoldier(offscreen, i * CELL_W + CELL_CX, CELL_CY, category, side, tier, false, {
        ...anim,
        facingRight: true,
        phase: 0,
        timeSec,
        isMoving: action === 'run',
        meleeElapsed: attacking ? ((i + 0.5) * duration) / frameCount : 0,
      });
    }
    if (soldierFrames.size >= 72) soldierFrames.delete(soldierFrames.keys().next().value!);
    soldierFrames.set(key, canvas);
    sheet = canvas;
  }
  if (anim.facingRight) {
    ctx.drawImage(sheet, frame * CELL_W, 0, CELL_W, CELL_H, x - CELL_CX, y - CELL_CY, CELL_W, CELL_H);
  } else {
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * CELL_W, 0, CELL_W, CELL_H, -x - CELL_CX, y - CELL_CY, CELL_W, CELL_H);
    ctx.restore();
  }
}
