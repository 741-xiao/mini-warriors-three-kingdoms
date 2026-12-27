import React, { useEffect, useRef, useState } from 'react';
import { BattleResult, PlayerState } from '../types/game';
import { BattleEngine, BattleHudSnapshot, EnemyUnitSpec, WORLD_H, WORLD_W } from '../engine/battleEngine';
import { BattleCamera } from '../engine/render/cameraController';
import { STRATAGEM_MAP } from '../data/stratagems';
import { WORLD_CITY_MAP } from '../data/worldMap';
import { HERO_TEMPLATES } from '../data/heroes';
import {
  IconCoin,
  IconExpPill,
  IconIron,
  IconSoulStone,
  IconStone,
  IconWood,
  IconYinYang,
  StratagemBadgeSvg,
} from './ui/SvgIcons';
import { formatSpacedNumber } from './ui/FloatingHud';
import { soundEngine } from '../audio/soundEngine';
import { desktop } from '../desktop';

interface BattleViewProps {
  playerState: PlayerState;
  cityId: string | null;
  battleTitle?: string;
  enemyLordName?: string;
  enemyLordLevel?: number;
  playerOnLeft?: boolean;
  customRewards?: { gold: number; wood: number; stone: number; iron: number; soulStones?: number; expPills?: number };
  enemySpecs: EnemyUnitSpec[];
  onFinish: (result: BattleResult) => void;
  onRetreat: () => void;
}

export const BattleView: React.FC<BattleViewProps> = ({
  playerState,
  cityId,
  enemyLordName,
  enemyLordLevel,
  playerOnLeft = true,
  customRewards,
  enemySpecs,
  onFinish,
  onRetreat,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const resumeLoop = useRef<(() => void) | null>(null);
  const renderFrameRef = useRef<(() => void) | null>(null);

  const fitScaleRef = useRef<number>(0.78);
  const userZoomRatioRef = useRef<number>(1.0);
  const viewportRef = useRef<{ w: number; h: number }>({ w: 1280, h: 720 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    pinchDist: number | null;
    pinchMidX: number | null;
    pinchMidY: number | null;
  }>({
    startX: 0,
    startY: 0,
    moved: false,
    pinchDist: null,
    pinchMidX: null,
    pinchMidY: null,
  });
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });

  const [hud, setHud] = useState<BattleHudSnapshot | null>(null);
  const [isCompact, setIsCompact] = useState<boolean>(false);
  const [speed, setSpeed] = useState(1);
  const [autoCast, setAutoCast] = useState(false);
  const [paused, setPaused] = useState(false);
  const [retreating, setRetreating] = useState(false);
  const [selectedStratagem, setSelectedStratagem] = useState<string | null>(null);
  const [cameraMoved, setCameraMoved] = useState(false);

  const city = cityId ? WORLD_CITY_MAP[cityId] : null;
  const rivalName = enemyLordName || city?.lordName || '敌方主帅';
  const rivalLv = enemyLordLevel || city?.level || enemySpecs[0]?.level || 10;

  useEffect(() => {
    const engine = new BattleEngine();
    engine.initBattle(
      playerState,
      enemySpecs,
      cityId,
      customRewards ||
        (city
          ? {
              gold: city.rewardGold,
              wood: city.rewardWood,
              stone: city.rewardStone,
              iron: city.rewardIron,
              soulStones: 12,
              expPills: 5,
            }
          : undefined),
      playerOnLeft
    );

    engineRef.current = engine;
    userZoomRatioRef.current = 1.0;
    setAutoCast(false);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    let dpr = 1;
    let resolutionLimit = 2;
    const syncViewportAndCamera = (resetToFit = false) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const viewW = Math.max(1, rect.width);
      const viewH = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, resolutionLimit);
      const backingW = Math.max(1, Math.round(viewW * dpr));
      const backingH = Math.max(1, Math.round(viewH * dpr));

      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW;
        canvas.height = backingH;
      }

      viewportRef.current = { w: viewW, h: viewH };
      setIsCompact(viewW < 920 || viewH < 560);

      const nextFit = BattleCamera.computeFitScale(viewW, viewH);
      fitScaleRef.current = nextFit;
      if (resetToFit) {
        userZoomRatioRef.current = 1.0;
        engine.camX = WORLD_W / 2;
        engine.camY = WORLD_H / 2;
      }
      engine.zoom = BattleCamera.clampZoom(nextFit * userZoomRatioRef.current, nextFit);
      engine.camera.clamp(viewW, viewH);
    };

    const renderFrame = () => {
      const { w, h } = viewportRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.render(ctx, w, h);
    };
    renderFrameRef.current = renderFrame;

    syncViewportAndCamera(true);
    setCameraMoved(false);
    setHud(engine.getHudSnapshot());
    renderFrame();

    // 高适应性 ResizeObserver：窗口缩放 / 任意长宽比变化立即重算 DPR 缓冲与最佳 fitScale
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        syncViewportAndCamera(false);
        renderFrame();
      });
      resizeObserver.observe(containerRef.current);
    }

    let raf = 0;
    let running = true;
    let lastTime = performance.now();
    let hudTimer = 0;
    let sampledFrames = 0;
    let sampledTime = 0;

    const loop = (now: number) => {
      if (!running || engine.finished) return;
      if (document.hidden) {
        lastTime = now;
        return;
      }

      if (engine.paused || engine.autoPausedByVisibility) return;
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;

      // 仅降低战场画布的像素密度，触控坐标和文字层保持原尺寸。
      sampledTime += rawDt;
      sampledFrames++;
      if (sampledTime >= 0.8) {
        if (sampledFrames / sampledTime < 52 && dpr > 1.25) {
          resolutionLimit = Math.max(1.25, dpr - 0.5);
          syncViewportAndCamera();
        }
        sampledFrames = 0;
        sampledTime = 0;
      }
      engine.step(rawDt);
      renderFrame();

      hudTimer += rawDt;
      if (hudTimer >= 0.12 || engine.finished) {
        hudTimer = 0;
        setHud(engine.getHudSnapshot());
      }
      if (!engine.finished) raf = requestAnimationFrame(loop);
    };

    const handleVisibilityChange = () => {
      if (document.hidden || (!desktop && window.innerWidth < window.innerHeight)) {
        engine.autoPausedByVisibility = true;
        pointersRef.current.clear();
        cancelAnimationFrame(raf);
      } else {
        engine.autoPausedByVisibility = false;
        lastTime = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
    };

    const handleWindowBlur = () => {
      pointersRef.current.clear();
      gestureRef.current.pinchDist = null;
      gestureRef.current.pinchMidX = null;
      gestureRef.current.pinchMidY = null;
    };

    resumeLoop.current = handleVisibilityChange;
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    handleVisibilityChange();

    return () => {
      running = false;
      resumeLoop.current = null;
      renderFrameRef.current = null;
      cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      engine.dispose();
    };
  }, [cityId, enemySpecs, playerOnLeft]);

  const speeds = [1, 2, 3, 4];

  const handleSpeedToggle = () => {
    soundEngine.playClick();
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    if (engineRef.current) engineRef.current.speedMultiplier = next;
  };

  const toggleRetreat = () => {
    soundEngine.playClick();
    if (engineRef.current) engineRef.current.paused = !retreating || paused;
    setRetreating(!retreating);
    if (retreating && !paused) resumeLoop.current?.();
  };

  useEffect(() => {
    if (hud?.finished && selectedStratagem) {
      setSelectedStratagem(null);
      if (engineRef.current) engineRef.current.selectedStratagemId = null;
    }
  }, [hud?.finished, selectedStratagem]);

  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (hud?.result) onFinish(hud.result);
      else if (selectedStratagem) {
        setSelectedStratagem(null);
        if (engineRef.current) engineRef.current.selectedStratagemId = null;
        if (engineRef.current?.paused) renderFrameRef.current?.();
      } else toggleRetreat();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (desktop && event.code === 'Space' && !event.altKey && !event.ctrlKey && !event.metaKey
          && !retreating && !hud?.finished) {
        event.preventDefault();
        if (!event.repeat) handlePauseToggle();
        return;
      }
      if (event.key === 'Escape' && selectedStratagem) {
        setSelectedStratagem(null);
        if (engineRef.current) engineRef.current.selectedStratagemId = null;
        if (engineRef.current?.paused) renderFrameRef.current?.();
      }
    };
    document.addEventListener('panelback', back, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('panelback', back, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [retreating, paused, hud?.result, hud?.finished, onFinish, selectedStratagem]);

  const handleAutoCastToggle = () => {
    soundEngine.playClick();
    const next = !autoCast;
    setAutoCast(next);
    setSelectedStratagem(null);
    if (engineRef.current) engineRef.current.selectedStratagemId = null;
    engineRef.current?.setAutoCast(next);
  };

  const handlePauseToggle = () => {
    soundEngine.playClick();
    const next = !paused;
    setPaused(next);
    if (engineRef.current) engineRef.current.paused = next;
    if (!next) resumeLoop.current?.();
  };

  const handleSelectStratagem = (sid: string) => {
    soundEngine.playClick();
    if (autoCast) {
      setAutoCast(false);
      engineRef.current?.setAutoCast(false);
    }
    const next = selectedStratagem === sid ? null : sid;
    setSelectedStratagem(next);
    if (engineRef.current) {
      engineRef.current.selectedStratagemId = next;
      if (engineRef.current.paused) renderFrameRef.current?.();
    }
  };

  const handleCancelStratagem = () => {
    soundEngine.playClick();
    setSelectedStratagem(null);
    if (engineRef.current) {
      engineRef.current.selectedStratagemId = null;
      if (engineRef.current.paused) renderFrameRef.current?.();
    }
  };

  const syncCameraMovedFlag = (eng: BattleEngine) => {
    const zoomChanged = Math.abs(userZoomRatioRef.current - 1.0) > 0.06;
    const panned = Math.hypot(eng.camX - WORLD_W / 2, eng.camY - WORLD_H / 2) > 48;
    setCameraMoved(zoomChanged || panned);
  };

  const handleRecenterCamera = () => {
    const eng = engineRef.current;
    if (!eng) return;
    soundEngine.playClick();
    userZoomRatioRef.current = 1.0;
    eng.camX = WORLD_W / 2;
    eng.camY = WORLD_H / 2;
    eng.zoom = BattleCamera.clampZoom(fitScaleRef.current, fitScaleRef.current);
    eng.camera.clamp(viewportRef.current.w, viewportRef.current.h);
    setCameraMoved(false);
    if (eng.paused) renderFrameRef.current?.();
  };

  const getPinchMetrics = (): { dist: number; midX: number; midY: number } | null => {
    if (pointersRef.current.size < 2) return null;
    const pts = Array.from(pointersRef.current.values());
    return {
      dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
      midX: (pts[0].x + pts[1].x) / 2,
      midY: (pts[0].y + pts[1].y) / 2,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (canvas && eng) {
      const rect = canvas.getBoundingClientRect();
      const world = eng.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
      eng.hoverWorldX = world.x;
      eng.hoverWorldY = world.y;
    }

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        pinchDist: null,
        pinchMidX: null,
        pinchMidY: null,
      };
    } else if (pointersRef.current.size >= 2) {
      const metrics = getPinchMetrics();
      gestureRef.current.moved = true;
      gestureRef.current.pinchDist = metrics?.dist ?? null;
      gestureRef.current.pinchMidX = metrics?.midX ?? null;
      gestureRef.current.pinchMidY = metrics?.midY ?? null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return;

    const rect = canvas.getBoundingClientRect();
    const world = eng.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    eng.hoverWorldX = world.x;
    eng.hoverWorldY = world.y;

    const prevPt = pointersRef.current.get(e.pointerId);
    if (!prevPt) {
      if (eng.paused && selectedStratagem) renderFrameRef.current?.();
      return;
    }

    const dx = e.clientX - prevPt.x;
    const dy = e.clientY - prevPt.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2) {
      const metrics = getPinchMetrics();
      if (metrics && gestureRef.current.pinchDist && gestureRef.current.pinchDist > 8) {
        const scaleRatio = metrics.dist / gestureRef.current.pinchDist;
        const fit = fitScaleRef.current;
        const prevZoom = eng.zoom;
        const nextZoom = BattleCamera.clampZoom(prevZoom * scaleRatio, fit);

        // 以双指中心为焦点的自然缩放与平移
        const localMidX = metrics.midX - rect.left;
        const localMidY = metrics.midY - rect.top;
        const worldBefore = eng.screenToWorld(localMidX, localMidY, rect.width, rect.height);
        eng.zoom = nextZoom;
        userZoomRatioRef.current = nextZoom / Math.max(0.1, fit);
        const worldAfter = eng.screenToWorld(localMidX, localMidY, rect.width, rect.height);
        eng.camX += worldBefore.x - worldAfter.x;
        eng.camY += worldBefore.y - worldAfter.y;

        if (gestureRef.current.pinchMidX !== null && gestureRef.current.pinchMidY !== null) {
          eng.camX -= (metrics.midX - gestureRef.current.pinchMidX) / nextZoom;
          eng.camY -= (metrics.midY - gestureRef.current.pinchMidY) / nextZoom;
        }
        eng.camera.clamp(rect.width, rect.height);
        syncCameraMovedFlag(eng);
        if (eng.paused) renderFrameRef.current?.();
      }
      gestureRef.current.pinchDist = metrics?.dist ?? null;
      gestureRef.current.pinchMidX = metrics?.midX ?? null;
      gestureRef.current.pinchMidY = metrics?.midY ?? null;
      gestureRef.current.moved = true;
    } else if (pointersRef.current.size === 1) {
      if (Math.hypot(e.clientX - gestureRef.current.startX, e.clientY - gestureRef.current.startY) > 6) {
        gestureRef.current.moved = true;
      }
      if (gestureRef.current.moved) {
        eng.camX -= dx / eng.zoom;
        eng.camY -= dy / eng.zoom;
        eng.camera.clamp(rect.width, rect.height);
        syncCameraMovedFlag(eng);
        if (eng.paused) renderFrameRef.current?.();
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>, isCancel = false) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size < 2) {
      gestureRef.current.pinchDist = null;
      gestureRef.current.pinchMidX = null;
      gestureRef.current.pinchMidY = null;
    }

    if (isCancel || gestureRef.current.moved) return;

    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return;

    if (selectedStratagem && pointersRef.current.size === 0) {
      const rect = canvas.getBoundingClientRect();
      const world = eng.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
      const ok = eng.castStratagem(selectedStratagem, world.x, world.y);
      if (ok) {
        setSelectedStratagem(null);
      }
      return;
    }

    // 双击战场快速重置镜头到全景居中
    if (!selectedStratagem && pointersRef.current.size === 0) {
      const now = performance.now();
      const prev = lastTapRef.current;
      if (now - prev.time < 300 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 28) {
        lastTapRef.current = { time: 0, x: 0, y: 0 };
        handleRecenterCamera();
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const worldBefore = eng.screenToWorld(localX, localY, rect.width, rect.height);

    const fit = fitScaleRef.current;
    const step = fit * 0.14;
    eng.zoom = BattleCamera.clampZoom(eng.zoom + (e.deltaY > 0 ? -step : step), fit);
    userZoomRatioRef.current = eng.zoom / Math.max(0.1, fit);

    const worldAfter = eng.screenToWorld(localX, localY, rect.width, rect.height);
    eng.camX += worldBefore.x - worldAfter.x;
    eng.camY += worldBefore.y - worldAfter.y;
    eng.camera.clamp(viewportRef.current.w, viewportRef.current.h);
    syncCameraMovedFlag(eng);
    if (eng.paused) renderFrameRef.current?.();
  };

  const formatTime = (sec: number) => {
    const rem = Math.max(0, Math.ceil((hud?.timeLimitSec ?? 180) - sec));
    const m = Math.floor(rem / 60);
    const s = rem % 60;
    return `0${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // 计算顶部【戰】字红蓝拔河条比例与实时在场总兵力
  const pAlive = hud?.playerAlive ?? 0;
  const eAlive = hud?.enemyAlive ?? 0;
  const totalLiveUnits = pAlive + eAlive;
  const totalAlive = Math.max(1, totalLiveUnits);
  const leftRatio = playerOnLeft ? (pAlive / totalAlive) * 100 : (eAlive / totalAlive) * 100;

  const ctrlBtnSize = isCompact ? 38 : 44;
  const pauseBtnSize = isCompact ? 38 : 44;
  const stratagemIconSize = isCompact ? 34 : 46;

  const obsidianGlass: React.CSSProperties = {
    background: 'rgba(18, 15, 13, 0.86)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    border: '1px solid rgba(214, 174, 108, 0.42)',
    boxShadow: 'inset 0 1px 0 rgba(245, 224, 176, 0.14), 0 4px 12px rgba(0, 0, 0, 0.45)',
    color: '#f6efe0',
  };

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#1c2419',
        userSelect: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
        onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
        onLostPointerCapture={(e) => handlePointerUpOrCancel(e, true)}
        onWheel={handleWheel}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
          userSelect: 'none',
          cursor: selectedStratagem ? 'crosshair' : 'grab',
        }}
      />

      {/* ==================== 1. 顶部：左主公圆盾 + 中央【戰】字拔河条 + 右敌帅名牌 ==================== */}
      <div
        style={{
          position: 'absolute',
          top: 'var(--safe-top)',
          left: 'var(--safe-left)',
          right: 'var(--safe-right)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 8,
          pointerEvents: 'none',
          zIndex: 12,
        }}
      >
        {/* 左上角名牌 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5, flexShrink: 1, minWidth: 0 }}>
          <div
            style={{
              ...obsidianGlass,
              display: 'flex',
              alignItems: 'center',
              gap: isCompact ? 6 : 8,
              borderRadius: 999,
              borderColor: playerOnLeft ? 'rgba(75, 163, 199, 0.5)' : 'rgba(194, 62, 43, 0.5)',
              padding: isCompact ? '2px 10px 2px 3px' : '3px 14px 3px 4px',
              maxWidth: '28vw',
            }}
          >
            <div
              style={{
                width: isCompact ? 24 : 28,
                height: isCompact ? 24 : 28,
                borderRadius: '50%',
                background: playerOnLeft
                  ? 'linear-gradient(180deg, #1d4256, #112633)'
                  : 'linear-gradient(180deg, #5e1d16, #36100c)',
                border: `1.5px solid ${playerOnLeft ? '#4ba3c7' : '#c23e2b'}`,
                color: '#e8c26b',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isCompact ? 11 : 12,
                flexShrink: 0,
              }}
            >
              {playerOnLeft ? playerState.lordLevel : rivalLv}
            </div>
            <span
              style={{
                fontSize: isCompact ? 11 : 13,
                fontWeight: 800,
                color: '#f6efe0',
                textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {playerOnLeft ? playerState.lordName : rivalName}{' '}
              <span
                style={{
                  color: playerOnLeft ? '#7fd0ef' : '#f29385',
                  fontSize: isCompact ? 10 : 11,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ({playerOnLeft ? hud?.playerAlive ?? 0 : hud?.enemyAlive ?? 0})
              </span>
            </span>
          </div>

        </div>

        {/* 正中：铜金框红蓝拔河条 + 菱形【戰】字大印 + 倒计时 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: isCompact ? 'min(330px, 40vw)' : 'min(420px, 44vw)',
            flexShrink: 0,
          }}
        >
          <div style={{ width: '100%', position: 'relative', height: isCompact ? 22 : 26, display: 'flex', alignItems: 'center' }}>
            <div
              style={{
                width: '100%',
                height: isCompact ? 10 : 12,
                borderRadius: 999,
                border: '1px solid rgba(214, 174, 108, 0.52)',
                background: 'rgba(16, 13, 11, 0.92)',
                overflow: 'hidden',
                display: 'flex',
                boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.65), 0 3px 10px rgba(0,0,0,0.48)',
              }}
            >
              <div
                style={{
                  width: `${leftRatio}%`,
                  height: '100%',
                  background: playerOnLeft
                    ? 'linear-gradient(90deg, #1f5573, #4ba3c7)'
                    : 'linear-gradient(90deg, #8a2016, #c23e2b)',
                  transition: 'width 0.18s ease',
                }}
              />
              <div
                style={{
                  flex: 1,
                  height: '100%',
                  background: playerOnLeft
                    ? 'linear-gradient(90deg, #c23e2b, #8a2016)'
                    : 'linear-gradient(90deg, #4ba3c7, #1f5573)',
                }}
              />
            </div>

            {/* 正中金色菱形【戰】字大印 */}
            <div
              style={{
                position: 'absolute',
                left: `${Math.max(12, Math.min(88, leftRatio))}%`,
                transform: 'translateX(-50%) rotate(45deg)',
                width: isCompact ? 22 : 26,
                height: isCompact ? 22 : 26,
                borderRadius: 3,
                background: 'linear-gradient(135deg, #f2d588 0%, #b88435 55%, #6e4816 100%)',
                border: '1.5px solid #18130f',
                boxShadow: '0 0 0 1px rgba(232, 194, 107, 0.65), 0 3px 8px rgba(0,0,0,0.58)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'left 0.18s ease',
              }}
            >
              <span
                style={{
                  transform: 'rotate(-45deg)',
                  fontSize: isCompact ? 12 : 14,
                  fontWeight: 900,
                  color: '#fff9eb',
                  textShadow: '0 1px 2px rgba(28, 16, 6, 0.9)',
                  fontFamily: 'KaiTi, STKaiti, serif',
                }}
              >
                戰
              </span>
            </div>
          </div>

          <div
            style={{
              marginTop: 2,
              padding: '1px 10px',
              borderRadius: 999,
              background: 'rgba(18, 15, 13, 0.78)',
              border:
                (hud?.timeLimitSec ?? 180) - (hud?.elapsedSec ?? 0) <= 30
                  ? '1px solid rgba(248, 113, 113, 0.65)'
                  : '1px solid rgba(214, 174, 108, 0.34)',
              color:
                (hud?.timeLimitSec ?? 180) - (hud?.elapsedSec ?? 0) <= 30
                  ? '#fca5a5'
                  : '#f6efe0',
              fontWeight: 800,
              fontSize: isCompact ? 11 : 12,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: 0.6,
              textShadow: '0 1px 2px rgba(0,0,0,0.8)',
            }}
          >
            {formatTime(hud?.elapsedSec ?? 0)}
          </div>
        </div>

        {/* 右上角名牌 + 半透明实时击溃战报流 */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 1, minWidth: 0 }}>
          <div
            style={{
              ...obsidianGlass,
              display: 'flex',
              alignItems: 'center',
              gap: isCompact ? 6 : 8,
              borderRadius: 999,
              borderColor: playerOnLeft ? 'rgba(194, 62, 43, 0.5)' : 'rgba(75, 163, 199, 0.5)',
              padding: isCompact ? '2px 3px 2px 10px' : '3px 4px 3px 14px',
              maxWidth: '28vw',
            }}
          >
            <span
              style={{
                fontSize: isCompact ? 11 : 13,
                fontWeight: 800,
                color: '#f6efe0',
                textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span
                style={{
                  color: playerOnLeft ? '#f29385' : '#7fd0ef',
                  fontSize: isCompact ? 10 : 11,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ({playerOnLeft ? hud?.enemyAlive ?? 0 : hud?.playerAlive ?? 0})
              </span>{' '}
              {playerOnLeft ? rivalName : playerState.lordName}
            </span>
            <div
              style={{
                width: isCompact ? 24 : 28,
                height: isCompact ? 24 : 28,
                borderRadius: '50%',
                background: playerOnLeft
                  ? 'linear-gradient(180deg, #5e1d16, #36100c)'
                  : 'linear-gradient(180deg, #1d4256, #112633)',
                border: `1.5px solid ${playerOnLeft ? '#c23e2b' : '#4ba3c7'}`,
                color: '#e8c26b',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isCompact ? 11 : 12,
                flexShrink: 0,
              }}
            >
              {playerOnLeft ? rivalLv : playerState.lordLevel}
            </div>
          </div>

          {/* 实时战况播报条 */}
          {hud?.feedMessages.slice(0, isCompact ? 1 : 4).map((msg, idx) => (
            <div
              key={`${msg}_${idx}`}
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(18, 15, 13, 0.80) 22%, rgba(18, 15, 13, 0.90))',
                borderRight: `2px solid ${msg.includes('敌军') ? '#e8c26b' : msg.includes('计略') ? '#4ba3c7' : '#c23e2b'}`,
                padding: isCompact ? '2px 9px 2px 18px' : '3px 11px 3px 24px',
                borderRadius: '4px 2px 2px 4px',
                fontSize: isCompact ? 11 : 12,
                fontWeight: 700,
                maxWidth: '30vw',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                color: msg.includes('敌军') ? '#e8c26b' : msg.includes('计略') ? '#8dd3ed' : '#f29b8e',
              }}
            >
              {msg}
            </div>
          ))}
        </div>
      </div>

      {/* ==================== 1.5 计略瞄准引导浮条（触屏/鼠标皆清晰可控） ==================== */}
      {selectedStratagem && STRATAGEM_MAP[selectedStratagem] && !hud?.finished && (
        <div
          style={{
            position: 'absolute',
            top: isCompact ? 'calc(var(--safe-top) + 46px)' : 'calc(var(--safe-top) + 56px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 14,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: isCompact ? '4px 10px' : '5px 14px',
            borderRadius: 999,
            background: 'rgba(18, 15, 13, 0.92)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            border: `1.5px solid ${STRATAGEM_MAP[selectedStratagem].targetSide === 'enemy' ? 'rgba(232, 194, 107, 0.85)' : 'rgba(75, 199, 138, 0.85)'}`,
            boxShadow: '0 6px 18px rgba(0,0,0,0.58)',
            color: '#f6efe0',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              fontSize: isCompact ? 11 : 12,
              fontWeight: 800,
              color: '#e8c26b',
              textShadow: '0 1px 2px rgba(0,0,0,0.8)',
            }}
          >
            【{STRATAGEM_MAP[selectedStratagem].name}】点击战场施放（
            {STRATAGEM_MAP[selectedStratagem].targetSide === 'enemy' ? '敌方区域' : '友方区域'}）
          </span>
          <button
            onClick={handleCancelStratagem}
            style={{
              pointerEvents: 'auto',
              padding: '2px 8px',
              borderRadius: 999,
              border: '1px solid rgba(214, 174, 108, 0.5)',
              background: 'rgba(42, 32, 24, 0.95)',
              color: '#f6efe0',
              fontSize: isCompact ? 10 : 11,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            取消
          </button>
        </div>
      )}

      {/* ==================== 2. 左下角：圆铜钮【撤】与【▶▶ 倍速/暂停】 ==================== */}
      {cameraMoved && !hud?.finished && (
        <button
          aria-label="重置视角"
          title="重置视角 (双击战场亦可)"
          onClick={handleRecenterCamera}
          style={{
            ...obsidianGlass,
            position: 'absolute',
            left: 'var(--safe-left)',
            bottom: `calc(var(--safe-bottom) + ${ctrlBtnSize + 8}px)`,
            zIndex: 12,
            borderRadius: 999,
            padding: isCompact ? '3px 9px' : '4px 12px',
            fontSize: isCompact ? 10 : 11,
            fontWeight: 800,
            color: '#e8c26b',
            borderColor: 'rgba(232, 194, 107, 0.58)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
            <path
              d="M2 6V2H6M10 2H14V6M14 10V14H10M6 14H2V10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          全景
        </button>
      )}
      <div
        style={{
          position: 'absolute',
          left: 'var(--safe-left)',
          bottom: 'var(--safe-bottom)',
          display: 'flex',
          alignItems: 'center',
          gap: isCompact ? 6 : 8,
          zIndex: 12,
        }}
      >
        <button
          onClick={toggleRetreat}
          title="鸣金撤军"
          style={{
            ...obsidianGlass,
            width: ctrlBtnSize,
            height: ctrlBtnSize,
            borderRadius: '50%',
            borderColor: 'rgba(194, 62, 43, 0.55)',
            fontSize: isCompact ? 13 : 15,
            fontWeight: 800,
            color: '#f5cdc6',
            cursor: 'pointer',
          }}
        >
          撤
        </button>

        <button
          onClick={handleSpeedToggle}
          title="切换战斗倍速 (1x / 2x / 3x / 4x)"
          style={{
            ...obsidianGlass,
            width: ctrlBtnSize,
            height: ctrlBtnSize,
            borderRadius: '50%',
            background: speed >= 2 ? 'rgba(38, 28, 16, 0.92)' : obsidianGlass.background,
            border: speed >= 2 ? '1.5px solid #e8c26b' : obsidianGlass.border,
            boxShadow:
              speed >= 2
                ? '0 0 0 1px rgba(232, 194, 107, 0.28), 0 4px 12px rgba(0, 0, 0, 0.5)'
                : obsidianGlass.boxShadow,
            color: speed >= 2 ? '#e8c26b' : '#f6efe0',
            fontSize: isCompact ? 12 : 13,
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            cursor: 'pointer',
          }}
        >
          {speed}x
        </button>

        <button
          onClick={handleAutoCastToggle}
          title={autoCast ? '自动施放计略：已开启' : '自动施放计略：已关闭'}
          style={{
            ...obsidianGlass,
            width: ctrlBtnSize,
            height: ctrlBtnSize,
            borderRadius: '50%',
            background: autoCast ? 'rgba(16, 36, 48, 0.92)' : obsidianGlass.background,
            border: autoCast ? '1.5px solid #4ba3c7' : obsidianGlass.border,
            boxShadow: autoCast
              ? '0 0 0 1px rgba(75, 163, 199, 0.3), 0 4px 12px rgba(0, 0, 0, 0.5)'
              : obsidianGlass.boxShadow,
            color: autoCast ? '#8fd8f2' : '#d8cbb4',
            fontSize: isCompact ? 11 : 12,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          自动
        </button>

        <button
          onClick={handlePauseToggle}
          title={desktop ? '暂停 / 继续 (空格)' : undefined}
          style={{
            ...obsidianGlass,
            width: pauseBtnSize,
            height: pauseBtnSize,
            borderRadius: '50%',
            background: paused ? 'rgba(38, 28, 16, 0.92)' : obsidianGlass.background,
            border: paused ? '1.5px solid #e8c26b' : obsidianGlass.border,
            color: paused ? '#e8c26b' : '#d8cbb4',
            fontSize: isCompact ? 11 : 12,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          {paused ? '继续' : '暂停'}
        </button>
      </div>

      {/* ==================== 3. 右下角：阴阳八卦点数 + 圆形计略释放栏 ==================== */}
      <div
        style={{
          position: 'absolute',
          right: 'var(--safe-right)',
          bottom: 'var(--safe-bottom)',
          display: 'flex',
          flexDirection: isCompact ? 'row' : 'column',
          alignItems: isCompact ? 'center' : 'flex-end',
          gap: isCompact ? 5 : 6,
          maxWidth: 'min(66vw, calc(100% - 186px - var(--safe-left) - var(--safe-right)))',
          zIndex: 12,
        }}
      >
        {/* 八卦点数悬浮提示 */}
        <div
          style={{
            ...obsidianGlass,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            borderRadius: 999,
            padding: isCompact ? '3px 8px 3px 5px' : '3px 12px 3px 7px',
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {selectedStratagem && (
            <span
              style={{
                fontSize: isCompact ? 11 : 12,
                fontWeight: 800,
                color: '#e8c26b',
                marginRight: isCompact ? 0 : 4,
                textShadow: '0 1px 2px rgba(0,0,0,0.9)',
                ...(isCompact
                  ? {
                      position: 'absolute',
                      bottom: 'calc(100% + 5px)',
                      right: 0,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: 'rgba(18, 15, 13, 0.9)',
                      border: '1px solid rgba(232, 194, 107, 0.5)',
                      whiteSpace: 'nowrap',
                    }
                  : {}),
              }}
            >
              点击战场施放【{STRATAGEM_MAP[selectedStratagem]?.name}】
            </span>
          )}
          <IconYinYang size={isCompact ? 17 : 20} />
          <span
            style={{
              fontSize: isCompact ? 13 : 15,
              fontWeight: 800,
              color: '#e8c26b',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {hud?.baguaPoints ?? 0}
          </span>
        </div>

        <div
          className="desktop-strip"
          style={{
            ...obsidianGlass,
            display: 'flex',
            alignItems: 'center',
            gap: isCompact ? 4 : 8,
            padding: isCompact ? '4px 6px' : '6px 10px',
            scrollbarWidth: 'none',
            borderRadius: 12,
            overflowX: 'auto',
            maxWidth: '100%',
          }}
        >
          {playerState.equippedStratagems.map((sid) => {
            const def = STRATAGEM_MAP[sid];
            if (!def) return null;
            const cd = Math.ceil(hud?.stratagemCooldowns[sid] ?? 0);
            const canCast = !paused && cd <= 0 && (hud?.baguaPoints ?? 0) >= def.cost;
            const active = selectedStratagem === sid;

            return (
              <button
                key={sid}
                disabled={!canCast}
                onClick={() => handleSelectStratagem(sid)}
                style={{
                  background: active ? 'rgba(232, 194, 107, 0.16)' : 'rgba(255, 248, 230, 0.03)',
                  border: active ? '1px solid #e8c26b' : '1px solid rgba(214, 174, 108, 0.2)',
                  borderRadius: 8,
                  padding: isCompact ? '3px 5px' : '4px 7px',
                  minWidth: isCompact ? 50 : 62,
                  cursor: canCast ? 'pointer' : 'not-allowed',
                  opacity: canCast ? 1 : 0.48,
                  boxShadow: active ? '0 0 8px rgba(232, 194, 107, 0.35)' : 'none',
                  transition: 'border-color 0.12s ease, background 0.12s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  flexShrink: 0,
                }}
              >
                <div style={{ position: 'relative', lineHeight: 0 }}>
                  <StratagemBadgeSvg id={sid} size={stratagemIconSize} />
                  <span
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -4,
                      minWidth: 16,
                      height: 15,
                      padding: '0 3px',
                      borderRadius: 999,
                      background: 'rgba(18, 15, 13, 0.92)',
                      border: '1px solid rgba(232, 194, 107, 0.65)',
                      color: '#e8c26b',
                      fontSize: 10,
                      fontWeight: 800,
                      lineHeight: '13px',
                      fontVariantNumeric: 'tabular-nums',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {def.cost}
                  </span>
                  {cd > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: '50%',
                        background: 'rgba(12, 10, 8, 0.78)',
                        border: '1px solid rgba(214, 174, 108, 0.35)',
                        color: '#f6efe0',
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: isCompact ? 12 : 14,
                      }}
                    >
                      {cd}s
                    </div>
                  )}
                </div>
                <span
                  style={{
                    fontSize: isCompact ? 10 : 11,
                    fontWeight: 700,
                    color: active ? '#e8c26b' : '#f6efe0',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {def.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== 4. 战后黑漆鎏金结算（含三星战功评定 + 魂石/经验丹掉落） ==================== */}
      {retreating && !hud?.finished && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(10, 8, 7, 0.72)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 32,
          }}
        >
          <div
            role="dialog"
            className="mw-wood-modal"
            style={{
              textAlign: 'center',
              width: 300,
              background: 'linear-gradient(180deg, rgba(28, 23, 19, 0.96), rgba(16, 13, 11, 0.98))',
              border: '1.5px solid rgba(214, 174, 108, 0.52)',
              boxShadow: 'inset 0 1px 0 rgba(245, 224, 176, 0.16), 0 18px 44px rgba(0, 0, 0, 0.78)',
              padding: '22px 18px 18px',
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 800, color: '#f6efe0', marginBottom: 18, letterSpacing: 1 }}>
              撤军返回布阵？
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                className="mw-btn-blue"
                style={{
                  padding: '8px 18px',
                  background: 'linear-gradient(180deg, #b83a28, #852014)',
                  border: '1px solid rgba(232, 194, 107, 0.5)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 220, 200, 0.25), 0 2px 8px rgba(0,0,0,0.45)',
                  color: '#f6efe0',
                  textShadow: '0 1px 2px rgba(0,0,0,0.7)',
                }}
                onClick={onRetreat}
              >
                撤军
              </button>
              <button
                className="mw-btn-gold"
                style={{
                  padding: '8px 18px',
                  background: 'linear-gradient(180deg, #ebd083 0%, #c9973e 60%, #a37424 100%)',
                  border: '1px solid rgba(246, 225, 168, 0.65)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 248, 220, 0.45), 0 2px 8px rgba(0,0,0,0.45)',
                  color: '#221408',
                  textShadow: 'none',
                }}
                onClick={toggleRetreat}
              >
                继续战斗
              </button>
            </div>
          </div>
        </div>
      )}
      {hud?.finished && hud.result && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(10, 8, 7, 0.74)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 35,
          }}
        >
          <div
            className="mw-wood-modal"
            role="dialog"
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: 660,
              maxWidth: 'calc(100% - 16px - var(--safe-left) - var(--safe-right))',
              maxHeight: isCompact
                ? 'calc(100% - 20px - var(--safe-area-top) - var(--safe-area-bottom))'
                : 'calc(100% - 32px - var(--safe-area-top) - var(--safe-area-bottom))',
              padding: isCompact ? '20px 10px 10px' : '26px 14px 14px',
              background: 'linear-gradient(180deg, rgba(28, 23, 19, 0.96), rgba(16, 13, 11, 0.98))',
              border: '1.5px solid rgba(214, 174, 108, 0.54)',
              boxShadow: 'inset 0 1px 0 rgba(245, 224, 176, 0.16), 0 20px 50px rgba(0, 0, 0, 0.82)',
            }}
          >
            <div
              className="mw-plaque-header"
              style={{
                background: hud.result.victory
                  ? 'linear-gradient(180deg, #2d2219 0%, #19130e 100%)'
                  : 'linear-gradient(180deg, #331c18 0%, #1d100d 100%)',
                border: '1.5px solid rgba(232, 194, 107, 0.65)',
                boxShadow: 'inset 0 1px 0 rgba(245, 224, 176, 0.2), 0 4px 14px rgba(0,0,0,0.6)',
              }}
            >
              <span
                style={{
                  fontSize: isCompact ? 16 : 20,
                  letterSpacing: isCompact ? 4 : 6,
                  fontWeight: 900,
                  color: '#e8c26b',
                  textShadow: '0 1px 3px rgba(0,0,0,0.85)',
                }}
              >
                {hud.result.victory ? '大获全胜' : '鸣金收兵'}
              </span>
            </div>

            <div className="mw-scroll" style={{ minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
              {hud.result.victory && (
                <div style={{ textAlign: 'center', marginTop: 2 }}>
                  {[1, 2, 3].map((n) => (
                    <span
                      key={n}
                      style={{
                        fontSize: isCompact ? 18 : 26,
                        margin: '0 4px',
                        color: n <= hud.result!.starsEarned ? '#e8c26b' : 'rgba(214, 174, 108, 0.22)',
                        textShadow: n <= hud.result!.starsEarned ? '0 2px 8px rgba(232, 194, 107, 0.4)' : 'none',
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>
              )}

              <div
                style={{
                  textAlign: 'center',
                  marginTop: isCompact ? 2 : 4,
                  marginBottom: isCompact ? 6 : 10,
                  color: '#d8cbb4',
                  fontWeight: 700,
                  lineHeight: 1.4,
                }}
              >
                <span style={{ fontSize: isCompact ? 11 : 13, fontVariantNumeric: 'tabular-nums' }}>
                  耗时 {hud.result.durationSec} 秒 · 我军残余 {hud.result.playerRemaining}/{hud.result.playerTotal} · 敌军残余{' '}
                  {hud.result.enemyRemaining}/{hud.result.enemyTotal}
                </span>
                {hud.result.mvpHeroId && HERO_TEMPLATES[hud.result.mvpHeroId] && (
                  <span style={{ marginLeft: 8, color: '#e8c26b', fontSize: isCompact ? 11 : 13, whiteSpace: 'nowrap' }}>
                    本阵首功：{HERO_TEMPLATES[hud.result.mvpHeroId].name}
                  </span>
                )}
              </div>

              <div
                className="mw-parchment-card"
                style={{
                  padding: isCompact ? '5px 8px' : '7px 10px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-around',
                  gap: isCompact ? 6 : 8,
                  marginBottom: isCompact ? 6 : 10,
                  fontWeight: 800,
                  fontSize: isCompact ? 11 : 13,
                  fontVariantNumeric: 'tabular-nums',
                  background: 'linear-gradient(180deg, #f7f0df 0%, #eadbc0 100%)',
                  border: '1px solid rgba(168, 130, 74, 0.48)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 252, 244, 0.7)',
                  color: '#2d1e12',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <IconCoin size={isCompact ? 15 : 18} /> +{formatSpacedNumber(hud.result.rewards.gold)}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <IconWood size={isCompact ? 15 : 18} /> +{formatSpacedNumber(hud.result.rewards.wood)}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <IconStone size={isCompact ? 15 : 18} /> +{formatSpacedNumber(hud.result.rewards.stone)}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <IconIron size={isCompact ? 15 : 18} /> +{formatSpacedNumber(hud.result.rewards.iron)}
                </span>
                {hud.result.rewards.soulStones && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#6b2fa0' }}>
                    <IconSoulStone size={isCompact ? 15 : 18} /> +{hud.result.rewards.soulStones}
                  </span>
                )}
                {hud.result.rewards.expPills && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#24734d' }}>
                    <IconExpPill size={isCompact ? 15 : 18} /> +{hud.result.rewards.expPills}
                  </span>
                )}
              </div>

              <div
                className="mw-parchment-card"
                style={{
                  padding: isCompact ? '6px 8px' : '8px 10px',
                  background: 'linear-gradient(180deg, #f7f0df 0%, #eadbc0 100%)',
                  border: '1px solid rgba(168, 130, 74, 0.48)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 252, 244, 0.7)',
                  color: '#2d1e12',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr 1fr 0.75fr 0.7fr',
                    gap: 4,
                    fontSize: isCompact ? 11 : 12,
                    fontWeight: 800,
                    color: '#5a422b',
                    borderBottom: '1px solid rgba(168, 130, 74, 0.45)',
                    paddingBottom: 3,
                    marginBottom: 4,
                  }}
                >
                  <span>出阵将领</span>
                  <span>总伤害</span>
                  <span>总治疗</span>
                  <span>斩敌数</span>
                  <span>状态</span>
                </div>
                {Object.values(hud.result.heroStats)
                  .filter((s) => s.side === 'player')
                  .sort((a, b) => b.damage + b.heal - (a.damage + a.heal))
                  .map((st, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.2fr 1fr 1fr 0.75fr 0.7fr',
                        gap: 4,
                        fontSize: isCompact ? 11 : 12,
                        fontVariantNumeric: 'tabular-nums',
                        padding: isCompact ? '3px 0' : '4px 0',
                        borderBottom: '1px dashed rgba(138,100,52,0.26)',
                      }}
                    >
                      <span style={{ fontWeight: 800, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {st.name}
                      </span>
                      <span style={{ color: '#a82c1d', fontWeight: 800 }}>{formatSpacedNumber(st.damage)}</span>
                      <span style={{ color: '#24734d', fontWeight: 800 }}>{formatSpacedNumber(st.heal)}</span>
                      <span style={{ fontWeight: 800 }}>{st.kills}</span>
                      <span style={{ color: st.alive ? '#24734d' : '#a82c1d', fontWeight: 800 }}>
                        {st.alive ? '凯旋' : '重伤'}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: isCompact ? 7 : 10, flexShrink: 0 }}>
              <button
                className="mw-btn-gold"
                style={{
                  padding: isCompact ? '6px 32px' : '8px 42px',
                  fontSize: isCompact ? 14 : 15,
                  letterSpacing: 3,
                  background: 'linear-gradient(180deg, #ebd083 0%, #c9973e 60%, #a37424 100%)',
                  border: '1px solid rgba(246, 225, 168, 0.7)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 248, 220, 0.45), 0 3px 10px rgba(0,0,0,0.45)',
                  color: '#221408',
                  textShadow: 'none',
                }}
                onClick={() => {
                  soundEngine.playClick();
                  onFinish(hud.result!);
                }}
              >
                {hud.result.victory ? '凯旋班师' : '整军再战'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
