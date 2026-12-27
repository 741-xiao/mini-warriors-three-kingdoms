import { describe, expect, it, vi } from 'vitest';
import { forAll, genBool, genFloat, genInt, genOneOf, genString } from '../test/property';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SaveEnvelope,
  SaveManager,
  StorageAdapter,
  verifySaveSignature,
} from '../core/SaveManager';
import { SAVE_KEYS } from '../config/appConfig';
import {
  computeHeroStats,
  createInitialPlayerState,
  normalizePlayerState,
  refreshClock,
  spendOrders,
} from '../state/gameState';
import {
  FIXED_DT,
  FixedTimestepClock,
  MAX_FRAME_DT,
  MAX_SUBSTEPS,
  dampVelocity,
} from '../engine/battle/clock';
import { BattleCamera } from '../engine/render/cameraController';
import { BattleEngine, EnemyUnitSpec, WORLD_H, WORLD_W } from '../engine/battleEngine';
import { levelUpHero, upgradeHeroSkill } from '../systems/heroActions';
import { sweepCampaignStage } from '../systems/campaignActions';
import { CAMPAIGN_CHAPTERS } from '../data/campaigns';
import { HERO_LIST } from '../data/heroes';
import type { BattleLogEntry, OwnedHero, PlayerState } from '../types/game';

class MemoryStorageAdapter implements StorageAdapter {
  readonly name = 'MemoryStorage';
  readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

describe('Property-Based Bug & Invariant Regression Suite', () => {
  it('1. SaveManager tamper detection & raw backup holds for any random state and 1-char mutation', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      forAll(
        { seed: 1001, trials: 80 },
        (rng) => ({
          state: {
            gold: genInt(rng, 0, 999_999),
            lordLevel: genInt(rng, 1, 99),
            tag: genString(rng, 4, 16, 'abcdefghijklmnopqrstuvwxyz0123456789'),
            active: genBool(rng),
          },
          mutateTarget: genOneOf(rng, ['tag', 'signature'] as const),
          charIdxHint: genInt(rng, 0, 100),
        }),
        ({ state, mutateTarget, charIdxHint }) => {
          const adapter = new MemoryStorageAdapter();
          const fallback = { gold: 0, lordLevel: 1, tag: 'default', active: false };
          const manager = new SaveManager<typeof state>({ adapter });

          manager.save(state);
          const raw = adapter.getItem(SAVE_KEYS.CURRENT)!;
          const env = JSON.parse(raw) as SaveEnvelope<typeof state>;

          // Perform an exact 1-character mutation inside either data.tag or signature
          const mutatedEnv: SaveEnvelope<typeof state> = {
            ...env,
            data: { ...env.data },
          };
          if (mutateTarget === 'tag') {
            const s = mutatedEnv.data.tag;
            const pos = charIdxHint % s.length;
            const replacement = s[pos] === 'a' ? 'b' : 'a';
            mutatedEnv.data.tag = s.slice(0, pos) + replacement + s.slice(pos + 1);
          } else {
            const s = mutatedEnv.signature;
            const pos = charIdxHint % s.length;
            const replacement = s[pos] === '0' ? '1' : '0';
            mutatedEnv.signature = s.slice(0, pos) + replacement + s.slice(pos + 1);
          }

          const tamperedRaw = JSON.stringify(mutatedEnv);
          expect(tamperedRaw).not.toBe(raw);
          expect(verifySaveSignature(mutatedEnv)).toBe(false);

          adapter.setItem(SAVE_KEYS.CURRENT, tamperedRaw);
          const loaded = manager.load(() => ({ ...fallback }));
          expect(loaded.tampered).toBe(true);
          expect(loaded.migrated).toBe(false);
          expect(adapter.getItem(SAVE_KEYS.BACKUP)).toBe(tamperedRaw);
          expect(loaded.data).toEqual(fallback);
        }
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('2. SaveManager legacy v1 -> v2 migration & normalizePlayerState strips log_init_ and signs v2', () => {
    forAll(
      { seed: 2002, trials: 60 },
      (rng) => {
        const initCount = genInt(rng, 0, 6);
        const realCount = genInt(rng, 0, 5);
        const logs: BattleLogEntry[] = [];
        for (let i = 0; i < initCount; i++) {
          logs.push({
            id: `log_init_${i}_${genString(rng, 2, 6)}`,
            timeText: '12:00',
            title: 'init',
            summary: 'stub',
            victory: true,
          });
        }
        for (let i = 0; i < realCount; i++) {
          logs.push({
            id: `log_real_${i}_${genString(rng, 2, 6)}`,
            timeText: '12:05',
            title: 'battle',
            summary: 'real',
            victory: genBool(rng),
          });
        }
        return {
          gold: genInt(rng, 0, 500_000),
          omitFood: genBool(rng),
          omitDefenseFormation: genBool(rng),
          omitTalismans: genBool(rng),
          omitTroopLevels: genBool(rng),
          logs,
          expectedRealCount: realCount,
        };
      },
      ({ gold, omitFood, omitDefenseFormation, omitTalismans, omitTroopLevels, logs, expectedRealCount }) => {
        const fallback = createInitialPlayerState();
        const legacyV1: Record<string, unknown> = {
          lordName: '旧版主公',
          gold,
          heroes: fallback.heroes,
          buildings: { palace: 4 },
          formation: fallback.formation,
          battleLogs: logs,
        };
        if (!omitFood) legacyV1.food = 1234;
        if (!omitDefenseFormation) legacyV1.defenseFormation = [];
        if (!omitTalismans) legacyV1.talismans = [];
        if (!omitTroopLevels) legacyV1.troopLevels = { shield: 5 };

        const adapter = new MemoryStorageAdapter();
        adapter.setItem(SAVE_KEYS.LEGACY_V1, JSON.stringify(legacyV1));
        const manager = new SaveManager<PlayerState>({ adapter });

        const loaded = manager.load(() => createInitialPlayerState());
        expect(loaded.migrated).toBe(true);
        expect(loaded.tampered).toBe(false);

        const normalized = normalizePlayerState(loaded.data, fallback);
        expect(normalized.gold).toBe(gold);
        expect(normalized.battleLogs.some((l) => l.id.startsWith('log_init_'))).toBe(false);
        expect(normalized.battleLogs.length).toBe(expectedRealCount);
        expect(normalized.defenseFormation.length).toBeGreaterThan(0);
        expect(typeof normalized.food).toBe('number');
        expect(Array.isArray(normalized.talismans)).toBe(true);

        const savedV2Raw = adapter.getItem(SAVE_KEYS.CURRENT);
        expect(savedV2Raw).not.toBeNull();
        const env = JSON.parse(savedV2Raw!) as SaveEnvelope<PlayerState>;
        expect(env.schemaVersion).toBe(CURRENT_SAVE_SCHEMA_VERSION);
        expect(verifySaveSignature(env)).toBe(true);
      }
    );
  });

  it('3. dampVelocity is frame-rate invariant across subdivisions', () => {
    forAll(
      { seed: 3003, trials: 150 },
      (rng) => ({
        v: genFloat(rng, -500, 500),
        factor: genFloat(rng, 0.1, 0.99),
        duration: genFloat(rng, 0.05, 1.0),
        n: genInt(rng, 1, 30),
      }),
      ({ v, factor, duration, n }) => {
        const single = dampVelocity(v, factor, duration);
        let stepped = v;
        const subDt = duration / n;
        for (let i = 0; i < n; i++) {
          stepped = dampVelocity(stepped, factor, subDt);
        }
        expect(Math.abs(stepped - single)).toBeLessThanOrEqual(1e-4);
      }
    );
  });

  it('4. FixedTimestepClock conserves clamped scaled time and never exceeds MAX_SUBSTEPS per frame', () => {
    forAll(
      { seed: 4004, trials: 100 },
      (rng) => {
        const frameCount = genInt(rng, 5, 35);
        const conservative = genBool(rng, 0.65);
        const frames: Array<{ dt: number; speed: number }> = [];
        for (let i = 0; i < frameCount; i++) {
          frames.push({
            dt: conservative ? genFloat(rng, 0, 0.04) : genFloat(rng, 0, 0.15),
            speed: conservative ? genFloat(rng, 0.25, 2.0) : genFloat(rng, 0.5, 6.0),
          });
        }
        return { frames };
      },
      ({ frames }) => {
        const clock = new FixedTimestepClock();
        let totalClampedScaled = 0;
        let spiralDropOccurred = false;

        for (const { dt, speed } of frames) {
          const prevRemainder = clock.getAlpha() * FIXED_DT;
          const clampedScaled = Math.min(MAX_FRAME_DT, dt) * speed;
          let stepCallbacks = 0;

          const steps = clock.advance(dt, speed, (fixedDt) => {
            expect(fixedDt).toBe(FIXED_DT);
            stepCallbacks++;
          });

          expect(steps).toBe(stepCallbacks);
          expect(steps).toBeLessThanOrEqual(MAX_SUBSTEPS);
          expect(clock.getAlpha()).toBeGreaterThanOrEqual(0);
          expect(clock.getAlpha()).toBeLessThanOrEqual(1);

          if (steps >= MAX_SUBSTEPS && prevRemainder + clampedScaled - steps * FIXED_DT > FIXED_DT) {
            spiralDropOccurred = true;
          }
          totalClampedScaled += clampedScaled;
        }

        if (!spiralDropOccurred) {
          const accounted = clock.getStepCount() * FIXED_DT + clock.getAlpha() * FIXED_DT;
          expect(Math.abs(accounted - totalClampedScaled)).toBeLessThanOrEqual(1e-5);
        }
      }
    );
  });

  it('5. BattleEngine headless simulation is deterministic and isolated from visualRng', () => {
    const baseState = createInitialPlayerState();
    const enemySpecs: EnemyUnitSpec[] = [
      { heroId: 'huaxiong', level: 5, troopId: 'cavalry_heavy', row: 1, col: 0 },
      { heroId: 'dongzhuo', level: 5, troopId: 'shield_big', row: 2, col: 0 },
      { heroId: 'lisu', level: 5, troopId: 'archer_base', row: 2, col: 2 },
    ];

    forAll(
      { seed: 5005, trials: 10 },
      (rng) => ({
        battleSeed: genInt(rng, 1, 0x7fffffff),
        preVisualRolls: genInt(rng, 1, 40),
        midVisualRolls: genInt(rng, 1, 15),
      }),
      ({ battleSeed, preVisualRolls, midVisualRolls }) => {
        const engA = new BattleEngine({ headless: true, seed: battleSeed });
        const engB = new BattleEngine({ headless: true, seed: battleSeed });

        let attacksA = 0;
        let attacksB = 0;
        engA.events.on('unit:attack', () => attacksA++);
        engB.events.on('unit:attack', () => attacksB++);

        engA.initBattle(baseState, enemySpecs, 'prop_test', undefined, true);
        engB.initBattle(baseState, enemySpecs, 'prop_test', undefined, true);

        // Perturb engB's visualRng heavily before and during stepping
        for (let i = 0; i < preVisualRolls; i++) engB.visualRng.next();

        for (let frame = 0; frame < 120 && !engA.finished && !engB.finished; frame++) {
          if (frame % 10 === 0) {
            for (let j = 0; j < midVisualRolls; j++) engB.visualRng.next();
          }
          engA.step(1 / 30);
          engB.step(1 / 30);
        }

        const snapA = engA.getHudSnapshot();
        const snapB = engB.getHudSnapshot();
        engA.dispose();
        engB.dispose();

        expect(snapA.playerAlive).toBe(snapB.playerAlive);
        expect(snapA.enemyAlive).toBe(snapB.enemyAlive);
        expect(snapA.elapsedSec).toBeCloseTo(snapB.elapsedSec, 6);
        expect(attacksA).toBe(attacksB);
      }
    );
  });

  it('6. refreshClock & spendOrders satisfy monotonic recovery, remainder preservation, and bounds', () => {
    const baseState = createInitialPlayerState();
    const baseTime = new Date('2026-06-15T10:00:00Z').getTime();

    forAll(
      { seed: 6006, trials: 100 },
      (rng) => {
        const maxStamina = genInt(rng, 60, 240);
        const startStamina = genInt(rng, 0, maxStamina);
        const dt1 = genInt(rng, 0, 15 * 60 * 1000);
        const dt2 = genInt(rng, 0, 15 * 60 * 1000);
        const spendCost = genInt(rng, 0, maxStamina + 40);
        return { maxStamina, startStamina, dt1, dt2, spendCost };
      },
      ({ maxStamina, startStamina, dt1, dt2, spendCost }) => {
        const s0: PlayerState = {
          ...baseState,
          dailyDate: '2026-06-15',
          stamina: startStamina,
          maxStamina,
          staminaUpdatedAt: baseTime,
        };

        // Monotonic recovery up to maxStamina
        const s1 = refreshClock(s0, baseTime + dt1);
        expect(s1.stamina).toBeGreaterThanOrEqual(startStamina);
        expect(s1.stamina).toBeLessThanOrEqual(maxStamina);

        // Remainder preservation: two sequential ticks == single combined tick
        const s2Split = refreshClock(s1, baseTime + dt1 + dt2);
        const s2Combined = refreshClock(s0, baseTime + dt1 + dt2);
        expect(s2Split.stamina).toBe(s2Combined.stamina);
        expect(s2Split.stamina).toBeGreaterThanOrEqual(s1.stamina);
        expect(s2Split.stamina).toBeLessThanOrEqual(maxStamina);

        // spendOrders always keeps stamina within [0, maxStamina]
        const spent = spendOrders(s2Split, spendCost);
        expect(spent.stamina).toBeGreaterThanOrEqual(0);
        expect(spent.stamina).toBeLessThanOrEqual(maxStamina);
      }
    );
  });

  it('7. computeHeroStats is safe for out-of-range squadSizeTechLv, bounded, and monotonic in hero level', () => {
    const heroIds = HERO_LIST.map((h) => h.id);
    forAll(
      { seed: 7007, trials: 100 },
      (rng) => {
        const tpl = HERO_LIST[genInt(rng, 0, heroIds.length - 1)];
        const weirdTechValues = [-100, -1, 0, 1, 2, 3, 4, 5, 50, 999, Number.NaN, Number.POSITIVE_INFINITY];
        const owned: OwnedHero = {
          templateId: tpl.id,
          level: genInt(rng, 1, 60),
          exp: 0,
          stars: genInt(rng, 1, 5),
          skillLevel: genInt(rng, 1, 15),
          awakened: genBool(rng, 0.25),
          troopId: tpl.defaultTroopId,
          troopLevel: genInt(rng, 1, 15),
          equipment: {},
        };
        return {
          owned,
          squadSizeTechLv: genOneOf(rng, weirdTechValues),
          legionTechLv: genInt(rng, 0, 20),
        };
      },
      ({ owned, squadSizeTechLv, legionTechLv }) => {
        const stats = computeHeroStats(owned, undefined, legionTechLv, squadSizeTechLv);
        expect(Number.isFinite(stats.hp) && stats.hp > 0).toBe(true);
        expect(Number.isFinite(stats.atk) && stats.atk > 0).toBe(true);
        expect(Number.isFinite(stats.def) && stats.def > 0).toBe(true);
        expect(Number.isFinite(stats.power) && stats.power > 0).toBe(true);
        expect(Number.isFinite(stats.soldierCount) && stats.soldierCount > 0).toBe(true);
        expect(stats.crit).toBeLessThanOrEqual(85);
        expect(stats.dodge).toBeLessThanOrEqual(65);

        const nextLvStats = computeHeroStats(
          { ...owned, level: owned.level + 1 },
          undefined,
          legionTechLv,
          squadSizeTechLv
        );
        expect(nextLvStats.power).toBeGreaterThanOrEqual(stats.power);
      }
    );
  });

  it('8. BattleCamera.clamp stays finite/bounded and screenToWorld center equals (cam.x, cam.y)', () => {
    forAll(
      { seed: 8008, trials: 120 },
      (rng) => ({
        w: genInt(rng, 320, 2560),
        h: genInt(rng, 240, 1440),
        zoom: genFloat(rng, 0.25, 2.5),
        x: genFloat(rng, -5000, 5000),
        y: genFloat(rng, -5000, 5000),
      }),
      ({ w, h, zoom, x, y }) => {
        const cam = new BattleCamera(WORLD_W, WORLD_H, zoom);
        cam.x = x;
        cam.y = y;
        cam.clamp(w, h);

        expect(Number.isFinite(cam.x)).toBe(true);
        expect(Number.isFinite(cam.y)).toBe(true);
        expect(cam.x).toBeGreaterThanOrEqual(0);
        expect(cam.x).toBeLessThanOrEqual(WORLD_W);
        expect(cam.y).toBeGreaterThanOrEqual(0);
        expect(cam.y).toBeLessThanOrEqual(WORLD_H);

        const center = cam.screenToWorld(w / 2, h / 2, w, h);
        expect(center.x).toBeCloseTo(cam.x, 8);
        expect(center.y).toBeCloseTo(cam.y, 8);
      }
    );
  });

  it('9. Domain actions keep resources non-negative and return exact original state ref on failure', () => {
    const templateState = createInitialPlayerState();
    const ownedHeroIds = Object.keys(templateState.heroes);
    const stage0 = CAMPAIGN_CHAPTERS[0].stages[0];

    forAll(
      { seed: 9009, trials: 80 },
      (rng) => ({
        gold: genInt(rng, 0, 50_000),
        food: genInt(rng, 0, 5_000),
        expPills: genInt(rng, 0, 4),
        stamina: genInt(rng, 0, 80),
        heroId: genOneOf(rng, ownedHeroIds),
        heroLv: genInt(rng, 1, 12),
        skillLv: genInt(rng, 1, 15),
        times: genOneOf(rng, [1, 5] as const),
        difficulty: genOneOf(rng, ['normal', 'elite', 'hard'] as const),
        lootRoll: genFloat(rng, 0, 0.999),
      }),
      ({ gold, food, expPills, stamina, heroId, heroLv, skillLv, times, difficulty, lootRoll }) => {
        const state: PlayerState = {
          ...templateState,
          lordLevel: 10,
          gold,
          food,
          expPills,
          stamina,
          heroes: {
            ...templateState.heroes,
            [heroId]: {
              ...templateState.heroes[heroId],
              level: heroLv,
              skillLevel: skillLv,
            },
          },
        };

        const lvRes = levelUpHero(state, heroId);
        if (!lvRes.ok) {
          expect(lvRes.state).toBe(state);
        } else {
          expect(lvRes.state.gold).toBeGreaterThanOrEqual(0);
          expect(lvRes.state.expPills).toBeGreaterThanOrEqual(0);
        }

        const skRes = upgradeHeroSkill(state, heroId);
        if (!skRes.ok) {
          expect(skRes.state).toBe(state);
        } else {
          expect(skRes.state.gold).toBeGreaterThanOrEqual(0);
          expect(skRes.state.food).toBeGreaterThanOrEqual(0);
        }

        const swRes = sweepCampaignStage(state, { stage: stage0, difficulty, times }, () => lootRoll);
        if (!swRes.ok) {
          expect(swRes.state).toBe(state);
        } else {
          expect(swRes.state.stamina).toBeGreaterThanOrEqual(0);
          expect(swRes.state.gold).toBeGreaterThanOrEqual(0);
          expect(swRes.state.food).toBeGreaterThanOrEqual(0);
        }
      }
    );
  });
});
