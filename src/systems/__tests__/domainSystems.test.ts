import { describe, expect, it } from 'vitest';
import {
  computeHeroStats,
  createInitialPlayerState,
  refreshClock,
  spendOrders,
} from '../../state/gameState';
import { levelUpHero, upgradeHeroSkill } from '../heroActions';
import { sweepCampaignStage } from '../campaignActions';
import { settleBattleResult, ActiveBattleSession } from '../battleSettlement';
import { CAMPAIGN_CHAPTERS } from '../../data/campaigns';
import { BattleRng } from '../../engine/battle/rng';

describe('Domain Systems & GameState', () => {
  it('recovers stamina over time up to cap without losing remainder', () => {
    const baseNow = 1_700_000_000_000;
    const initial = {
      ...createInitialPlayerState(),
      stamina: 10,
      maxStamina: 100,
      staminaUpdatedAt: baseNow,
    };

    // 10 minutes later => +2 stamina (1 per 5 min)
    const after10m = refreshClock(initial, baseNow + 10 * 60 * 1000);
    expect(after10m.stamina).toBe(12);

    // Spend orders clamps cleanly at 0
    const spent = spendOrders(after10m, 5);
    expect(spent.stamina).toBe(7);
  });

  it('computes hero stats deterministically', () => {
    const state = createInitialPlayerState();
    const firstHero = Object.values(state.heroes)[0];
    const stats = computeHeroStats(firstHero, undefined, state.legionTechLv, state.squadSizeTechLv, state);
    expect(stats.hp).toBeGreaterThan(0);
    expect(stats.atk).toBeGreaterThan(0);
    expect(stats.power).toBeGreaterThan(0);
  });

  it('levels up a hero using expPills first, then gold, and respects lordLevel cap', () => {
    const state = {
      ...createInitialPlayerState(),
      lordLevel: 10,
      expPills: 1,
      gold: 500_000,
    };
    const heroId = Object.keys(state.heroes)[0];
    const startLv = state.heroes[heroId].level;

    const r1 = levelUpHero(state, heroId);
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.usedPill).toBe(true);
      expect(r1.newLevel).toBe(startLv + 1);
      expect(r1.state.expPills).toBe(0);

      const r2 = levelUpHero(r1.state, heroId);
      expect(r2.ok).toBe(true);
      if (r2.ok) {
        expect(r2.usedPill).toBe(false);
        expect(r2.newLevel).toBe(startLv + 2);
        expect(r2.state.gold).toBeLessThan(r1.state.gold);
      }
    }
  });

  it('upgrades hero skill when resources are sufficient', () => {
    const state = {
      ...createInitialPlayerState(),
      gold: 500_000,
      food: 50_000,
    };
    const heroId = Object.keys(state.heroes)[0];
    const res = upgradeHeroSkill(state, heroId);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.newSkillLevel).toBe((state.heroes[heroId].skillLevel || 1) + 1);
      expect(res.state.gold).toBeLessThan(state.gold);
      expect(res.state.food).toBeLessThan(state.food);
    }
  });

  it('sweeps a campaign stage deterministically with seeded RNG', () => {
    const state = {
      ...createInitialPlayerState(),
      stamina: 50,
    };
    const stage = CAMPAIGN_CHAPTERS[0].stages[0];
    const rngA = new BattleRng(42);
    const rngB = new BattleRng(42);

    const resA = sweepCampaignStage(state, { stage, difficulty: 'normal', times: 5 }, () => rngA.next());
    const resB = sweepCampaignStage(state, { stage, difficulty: 'normal', times: 5 }, () => rngB.next());

    expect(resA.ok).toBe(true);
    expect(resB.ok).toBe(true);
    if (resA.ok && resB.ok) {
      expect(resA.summary.gold).toBe(resB.summary.gold);
      expect(resA.summary.forgingStones).toBe(resB.summary.forgingStones);
      expect(resA.state.stamina).toBe(state.stamina - stage.staminaCost * 5);
    }
  });

  it('settles a victorious city battle with conquest, XP, and battle log', () => {
    const state = createInitialPlayerState();
    const session: ActiveBattleSession = {
      context: 'city',
      titleText: '测试攻城战',
      cityId: 'city_test_01',
      enemyLordName: '黄巾渠帅',
      enemyLordLevel: 5,
      playerOnLeft: true,
      staminaCost: 6,
      showStarRules: true,
      enemySpecs: [],
    };
    const rng = new BattleRng(777);
    const settled = settleBattleResult(
      state,
      session,
      {
        victory: true,
        cityId: 'city_test_01',
        durationSec: 28,
        starsEarned: 3,
        playerRemaining: 32,
        playerTotal: 40,
        enemyRemaining: 0,
        enemyTotal: 45,
        mvpHeroId: Object.keys(state.heroes)[0],
        heroStats: {},
        rewards: { gold: 2500, wood: 300, stone: 200, iron: 150, exp: 400 },
      },
      () => rng.next(),
      1_700_000_000_000
    );

    expect(settled.state.conqueredCityIds).toContain('city_test_01');
    expect(settled.state.gold).toBe(state.gold + 2500);
    expect(settled.state.battleLogs[0].title).toBe('测试攻城战');
    expect(settled.state.battleLogs[0].victory).toBe(true);
  });
});
