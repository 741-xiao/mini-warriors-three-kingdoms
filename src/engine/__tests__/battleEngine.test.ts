import { describe, expect, it } from 'vitest';
import { BattleRng } from '../battle/rng';
import { FixedTimestepClock, FIXED_DT, dampVelocity } from '../battle/clock';
import { BattleCamera } from '../render/cameraController';
import { BattleEngine, EnemyUnitSpec, WORLD_H, WORLD_W } from '../battleEngine';
import { createInitialPlayerState } from '../../state/gameState';

describe('Battle Core Primitives', () => {
  it('BattleRng generates identical sequences for the same seed', () => {
    const a = new BattleRng(20261214);
    const b = new BattleRng(20261214);
    for (let i = 0; i < 50; i++) {
      expect(a.next()).toBe(b.next());
    }
    a.reset();
    expect(a.next()).toBe(new BattleRng(20261214).next());
  });

  it('FixedTimestepClock executes exact fixed steps and dampVelocity is frame-rate invariant', () => {
    const clock = new FixedTimestepClock();
    let ticks = 0;
    let totalDt = 0;
    clock.advance(FIXED_DT * 3.5, 1, (dt) => {
      ticks++;
      totalDt += dt;
    });
    expect(ticks).toBe(3);
    expect(totalDt).toBeCloseTo(FIXED_DT * 3, 6);

    // 2 steps of 1/60s should match 1 step of 1/30s
    const v60 = dampVelocity(dampVelocity(100, 0.8, 1 / 60), 0.8, 1 / 60);
    const v30 = dampVelocity(100, 0.8, 1 / 30);
    expect(v60).toBeCloseTo(v30, 5);
  });

  it('BattleCamera converts screenToWorld and clamps within world bounds', () => {
    const cam = new BattleCamera(WORLD_W, WORLD_H, 1);
    const center = cam.screenToWorld(500, 300, 1000, 600);
    expect(center.x).toBeCloseTo(WORLD_W / 2, 5);
    expect(center.y).toBeCloseTo(WORLD_H / 2, 5);

    cam.x = -9999;
    cam.y = 99999;
    cam.clamp(1000, 600);
    expect(cam.x).toBeGreaterThanOrEqual(120);
    expect(cam.y).toBeLessThanOrEqual(WORLD_H - 110);
  });
});

describe('Headless Deterministic BattleEngine', () => {
  function runHeadlessMatch(state: ReturnType<typeof createInitialPlayerState>, seed: number) {
    const engine = new BattleEngine({ headless: true, seed });
    const enemySpecs: EnemyUnitSpec[] = [
      { heroId: 'huaxiong', level: 3, troopId: 'infantry_t1', row: 1, col: 0 },
      { heroId: 'zhangbao', level: 3, troopId: 'archer_t1', row: 2, col: 2 },
    ];

    let started = false;
    let finished = false;
    let attackCount = 0;

    engine.events.on('battle:start', () => {
      started = true;
    });
    engine.events.on('unit:attack', () => {
      attackCount++;
    });
    engine.events.on('battle:finish', () => {
      finished = true;
    });

    engine.initBattle(state, enemySpecs, 'test_headless', undefined, true);

    // Simulate up to 60 seconds of combat in 1/30s frames
    for (let i = 0; i < 1800 && !engine.finished; i++) {
      engine.step(1 / 30);
    }

    const snapshot = engine.getHudSnapshot();
    const result = engine.result;
    engine.dispose();

    return { started, finished, attackCount, snapshot, result };
  }

  it('produces bit-for-bit identical outcomes for the same seed and emits lifecycle events', () => {
    const sharedState = createInitialPlayerState();
    const run1 = runHeadlessMatch(sharedState, 1337);
    const run2 = runHeadlessMatch(sharedState, 1337);

    expect(run1.started).toBe(true);
    expect(run1.attackCount).toBeGreaterThan(0);
    expect(run1.attackCount).toBe(run2.attackCount);
    expect(run1.snapshot.playerAlive).toBe(run2.snapshot.playerAlive);
    expect(run1.snapshot.enemyAlive).toBe(run2.snapshot.enemyAlive);
    expect(run1.snapshot.elapsedSec).toBeCloseTo(run2.snapshot.elapsedSec, 5);
    expect(run1.finished).toBe(run2.finished);
    if (run1.result && run2.result) {
      expect(run1.result.victory).toBe(run2.result.victory);
      expect(run1.result.playerRemaining).toBe(run2.result.playerRemaining);
      expect(run1.result.enemyRemaining).toBe(run2.result.enemyRemaining);
      expect(run1.result.mvpHeroId).toBe(run2.result.mvpHeroId);
    }
  });

  it('prevents units from stalling without attacking across mixed melee, ranged, and healer squads', () => {
    const state = createInitialPlayerState();
    const enemies: EnemyUnitSpec[] = [
      { heroId: 'caocao', troopId: 'cavalry_base', level: 6, row: 0, col: 0 },
      { heroId: 'caoren', troopId: 'shield_base', level: 6, row: 1, col: 0 },
      { heroId: 'dianwei', troopId: 'infantry_base', level: 6, row: 2, col: 0 },
      { heroId: 'xuhuang', troopId: 'spear_base', level: 6, row: 3, col: 0 },
      { heroId: 'guojia', troopId: 'mage_base', level: 6, row: 1, col: 2 },
      { heroId: 'caopi', troopId: 'archer_base', level: 6, row: 2, col: 2 },
      { heroId: 'xunyu', troopId: 'healer_base', level: 6, row: 3, col: 2 },
    ];
    const engine = new BattleEngine({ headless: true, seed: 42 });
    const attackByUid = new Map<number, number>();
    engine.events.on('unit:attack', (e) => {
      attackByUid.set(e.attackerUid, (attackByUid.get(e.attackerUid) || 0) + 1);
    });
    engine.initBattle(state, enemies, null, undefined, true);

    for (let i = 0; i < 20 * 30 && !engine.finished; i++) {
      engine.step(1 / 30);
    }

    const aliveHeroes = engine.units.filter((u) => u.alive && u.isHero);
    const stalledHeroes = aliveHeroes.filter((u) => (attackByUid.get(u.uid) || 0) === 0);
    expect(stalledHeroes.length).toBe(0);

    const aliveUnits = engine.units.filter((u) => u.alive);
    const activeUnits = aliveUnits.filter((u) => (attackByUid.get(u.uid) || 0) > 0);
    expect(activeUnits.length / Math.max(1, aliveUnits.length)).toBeGreaterThanOrEqual(0.95);
    engine.dispose();
  });
});
