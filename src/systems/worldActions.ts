import type { PlayerState, WorldCity } from '../types/game';
import { HERO_TEMPLATES } from '../data/heroes';
import { HERO_FAVORITE_GIFT } from '../data/triviaAndGifts';
import { WORLD_GIFT_FAVOR } from '../config/appConfig';

export interface WorldGiftSpec {
  id: string;
  costGold: number;
}

export function getWorldGiftFavorGain(state: PlayerState, heroId: string, giftId: string): number {
  const base =
    HERO_FAVORITE_GIFT[heroId] === giftId
      ? WORLD_GIFT_FAVOR.favoriteBonus
      : WORLD_GIFT_FAVOR.normalBonus;
  return base + state.buildings.postStation * WORLD_GIFT_FAVOR.postStationPerLv;
}

export type GiftWorldGeneralResult =
  | {
      ok: true;
      state: PlayerState;
      joined: boolean;
      wasOwned: boolean;
      favorGain: number;
      notice?: string;
    }
  | {
      ok: false;
      state: PlayerState;
      reason: 'no_hero' | 'not_controlled' | 'insufficient_gold';
    };

/** 大地图已占领名城拜访赠礼：累计好感度，满 100 招募名将或折算同名将魂 */
export function giftWorldCityGeneral(
  state: PlayerState,
  params: {
    city: WorldCity;
    gift: WorldGiftSpec;
  }
): GiftWorldGeneralResult {
  const { city, gift } = params;
  const hero = city.recruitHeroId ? HERO_TEMPLATES[city.recruitHeroId] : null;
  if (!hero) {
    return { ok: false, state, reason: 'no_hero' };
  }
  if (!state.conqueredCityIds.includes(city.id)) {
    return { ok: false, state, reason: 'not_controlled' };
  }
  if (state.gold < gift.costGold) {
    return { ok: false, state, reason: 'insufficient_gold' };
  }

  const id = hero.id;
  const gain = getWorldGiftFavorGain(state, id, gift.id);
  const total = (state.visitedHeroes[id] || 0) + gain;
  const joined = total >= WORLD_GIFT_FAVOR.maxFavor;
  const wasOwned = Boolean(state.heroes[id]);

  const next: PlayerState = {
    ...state,
    gold: state.gold - gift.costGold,
    visitedHeroes: {
      ...state.visitedHeroes,
      [id]: joined ? 0 : total,
    },
  };

  if (joined) {
    if (wasOwned) {
      next.heroSouls = {
        ...state.heroSouls,
        [id]: (state.heroSouls[id] || 0) + WORLD_GIFT_FAVOR.duplicateSouls,
      };
    } else {
      next.heroes = {
        ...state.heroes,
        [id]: {
          templateId: id,
          level: Math.min(state.lordLevel, Math.max(6, city.level - 2)),
          exp: 0,
          stars: 2,
          troopId: hero.defaultTroopId,
          troopLevel: state.troopLevels[hero.category] || 1,
          equipment: {},
        },
      };
    }
  }

  return {
    ok: true,
    state: next,
    joined,
    wasOwned,
    favorGain: gain,
    notice: joined ? (wasOwned ? `${hero.name}将魂 +${WORLD_GIFT_FAVOR.duplicateSouls}` : `${hero.name}已加入麾下`) : undefined,
  };
}
