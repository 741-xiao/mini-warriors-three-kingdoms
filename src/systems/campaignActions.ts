import type { PlayerState, TalismanItem } from '../types/game';
import type { CampaignDifficulty, CampaignStageDef } from '../data/campaigns';
import {
  CAMPAIGN_DIFFICULTY_MULTIPLIERS,
  CAMPAIGN_SWEEP_FOOD_PER_RUN,
} from '../config/appConfig';
import { BattleLootRoll, rollBattleLoot, spendOrders } from '../state/gameState';

export interface SweepCampaignSummary {
  stageName: string;
  times: 1 | 5;
  gold: number;
  wood: number;
  stone: number;
  iron: number;
  food: number;
  soulStones: number;
  forgingStones: number;
  droppedTalismans: TalismanItem[];
  surprises: NonNullable<BattleLootRoll['surpriseDrop']>[];
}

export type SweepCampaignResult =
  | { ok: true; state: PlayerState; summary: SweepCampaignSummary }
  | { ok: false; state: PlayerState; reason: 'insufficient_stamina'; message: string };

/** 战役关卡单次/五连扫荡 */
export function sweepCampaignStage(
  state: PlayerState,
  params: {
    stage: CampaignStageDef;
    difficulty: CampaignDifficulty;
    times: 1 | 5;
  },
  rng: () => number = Math.random
): SweepCampaignResult {
  const { stage, difficulty, times } = params;
  const staminaNeed = stage.staminaCost * times;
  if (state.stamina < staminaNeed) {
    return {
      ok: false,
      state,
      reason: 'insufficient_stamina',
      message: `军令不足！扫荡 ${times} 次需 ${staminaNeed} 军令。`,
    };
  }

  const diffMult = CAMPAIGN_DIFFICULTY_MULTIPLIERS[difficulty];
  const goldGain = Math.round(stage.rewardGold * diffMult) * times;
  const woodGain = Math.round(stage.rewardWood * diffMult) * times;
  const stoneGain = Math.round(stage.rewardWood * 0.6 * diffMult) * times;
  const ironGain = Math.round(stage.rewardIron * diffMult) * times;
  const foodGain = CAMPAIGN_SWEEP_FOOD_PER_RUN * times;
  const soulStonesGain = Math.round(stage.rewardSoulStones * diffMult) * times;

  let totalForgingStones = 0;
  const droppedTalismans: TalismanItem[] = [];
  const surprises: NonNullable<BattleLootRoll['surpriseDrop']>[] = [];
  const bonusHeroShards: Record<string, number> = {};

  for (let i = 0; i < times; i++) {
    const loot = rollBattleLoot('sweep', rng);
    totalForgingStones += loot.forgingStones;
    if (loot.droppedTalisman) {
      droppedTalismans.push(loot.droppedTalisman);
    }
    if (loot.surpriseDrop) {
      surprises.push(loot.surpriseDrop);
      if (loot.surpriseDrop.kind === 'high_talisman' && loot.surpriseDrop.talisman) {
        droppedTalismans.push(loot.surpriseDrop.talisman);
      } else if (
        loot.surpriseDrop.kind === 'hero_shards' &&
        loot.surpriseDrop.heroId &&
        loot.surpriseDrop.shards
      ) {
        bonusHeroShards[loot.surpriseDrop.heroId] =
          (bonusHeroShards[loot.surpriseDrop.heroId] || 0) + loot.surpriseDrop.shards;
      }
    }
  }

  const nextSouls = { ...state.heroSouls };
  for (const [hid, amt] of Object.entries(bonusHeroShards)) {
    nextSouls[hid] = (nextSouls[hid] || 0) + amt;
  }

  const nextState: PlayerState = {
    ...state,
    ...spendOrders(state, staminaNeed),
    gold: state.gold + goldGain,
    wood: state.wood + woodGain,
    stone: state.stone + stoneGain,
    iron: state.iron + ironGain,
    food: (state.food || 0) + foodGain,
    soulStones: state.soulStones + soulStonesGain,
    forgingStones: (state.forgingStones || 0) + totalForgingStones,
    talismans: [...droppedTalismans, ...(state.talismans || [])],
    heroSouls: nextSouls,
    dailyBattleWins: (state.dailyBattleWins || 0) + times,
  };

  return {
    ok: true,
    state: nextState,
    summary: {
      stageName: stage.name,
      times,
      gold: goldGain,
      wood: woodGain,
      stone: stoneGain,
      iron: ironGain,
      food: foodGain,
      soulStones: soulStonesGain,
      forgingStones: totalForgingStones,
      droppedTalismans,
      surprises,
    },
  };
}

export type ClaimStarChestResult =
  | { ok: true; state: PlayerState; bonusIngots: number; bonusStones: number; message: string }
  | { ok: false; state: PlayerState; reason: 'already_claimed' | 'insufficient_stars'; message?: string };

/** 领取章节累计星级宝箱（10★ / 20★ / 30★） */
export function claimCampaignStarChest(
  state: PlayerState,
  params: {
    chapterId: string;
    difficulty: CampaignDifficulty;
    reqStars: 10 | 20 | 30;
  }
): ClaimStarChestResult {
  const { chapterId, difficulty, reqStars } = params;
  const chestKey = `${chapterId}_${difficulty}_${reqStars}`;
  if (state.claimedCampaignChests.includes(chestKey)) {
    return { ok: false, state, reason: 'already_claimed' };
  }
  let totalStars = 0;
  for (let i = 1; i <= 10; i++) {
    totalStars += state.campaignStars[`${chapterId}_${difficulty}_${i}`] || 0;
  }
  if (totalStars < reqStars) {
    return {
      ok: false,
      state,
      reason: 'insufficient_stars',
      message: `需在本章累计获得 ${reqStars}★ 方可开启宝箱！（当前 ${totalStars}★）`,
    };
  }
  const bonusIngots = reqStars * 4;
  const bonusStones = reqStars * 2;
  return {
    ok: true,
    bonusIngots,
    bonusStones,
    message: `开启 ${reqStars}★ 战役宝箱：元宝 +${bonusIngots} · 紫色魂石 +${bonusStones}！`,
    state: {
      ...state,
      ingots: state.ingots + bonusIngots,
      soulStones: state.soulStones + bonusStones,
      claimedCampaignChests: [...state.claimedCampaignChests, chestKey],
    },
  };
}
