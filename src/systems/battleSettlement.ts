import type { BattleLogEntry, BattleResult, PlayerState } from '../types/game';
import type { EnemyUnitSpec } from '../engine/battleEngine';
import {
  BattleLootRoll,
  getHeroExpToNextLevel,
  getLordExpToNextLevel,
  refreshClock,
  rollBattleLoot,
  spendOrders,
} from '../state/gameState';

export interface ActiveBattleSession {
  context: 'city' | 'siege_defend' | 'campaign' | 'duel';
  titleText: string;
  cityId: string | null;
  enemyLordName: string;
  enemyLordLevel: number;
  playerOnLeft: boolean;
  staminaCost: number;
  showStarRules: boolean;
  campaignKey?: string;
  duelHeroId?: string;
  rewards?: {
    gold: number;
    wood: number;
    stone: number;
    iron: number;
    soulStones?: number;
    expPills?: number;
  };
  enemySpecs: EnemyUnitSpec[];
}

export interface BattleSettlementResult {
  state: PlayerState;
  lootRoll: BattleLootRoll | null;
  logEntry: BattleLogEntry;
}

function formatSpaced(amount: number): string {
  return Math.floor(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * 纯函数战后结算：处理君主/武将经验升级、战利品与兵符/将魂合并、城池攻占与解围、战役星级记录及战报生成。
 */
export function settleBattleResult(
  state: PlayerState,
  session: ActiveBattleSession,
  result: BattleResult,
  rng: () => number = Math.random,
  now: number = Date.now()
): BattleSettlementResult {
  const lootRoll = result.victory
    ? rollBattleLoot(session.context === 'campaign' ? 'boss' : 'normal', rng)
    : null;
  const timeText = new Date(now).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const prev = refreshClock(state, now);
  const nextConquered =
    result.victory && session.context === 'city' && result.cityId && !prev.conqueredCityIds.includes(result.cityId)
      ? [...prev.conqueredCityIds, result.cityId]
      : prev.conqueredCityIds;

  const nextSiege =
    result.victory && result.cityId
      ? (prev.siegeCityIds || []).filter((id) => id !== result.cityId)
      : prev.siegeCityIds;

  let lordLv = prev.lordLevel;
  let lordExp = prev.lordExp + result.rewards.exp;
  while (lordExp >= getLordExpToNextLevel(lordLv)) {
    lordExp -= getLordExpToNextLevel(lordLv);
    lordLv++;
  }

  const nextHeroes = { ...prev.heroes };
  const activeSlots = session.context === 'siege_defend' ? prev.defenseFormation : prev.formation;
  for (const slot of activeSlots) {
    const h = nextHeroes[slot.heroId];
    if (!h) continue;
    let hLv = h.level;
    let hExp = h.exp + Math.round(result.rewards.exp * 0.9);
    while (hLv < lordLv && hExp >= getHeroExpToNextLevel(hLv)) {
      hExp -= getHeroExpToNextLevel(hLv);
      hLv++;
    }
    nextHeroes[slot.heroId] = { ...h, level: hLv, exp: hExp };
  }

  const nextCampStars = { ...prev.campaignStars };
  if (result.victory && session.campaignKey) {
    nextCampStars[session.campaignKey] = Math.max(
      nextCampStars[session.campaignKey] || 0,
      result.starsEarned
    );
  }

  const nextSouls = { ...prev.heroSouls };
  const nextTalismans = [...prev.talismans];
  if (lootRoll?.droppedTalisman) nextTalismans.unshift(lootRoll.droppedTalisman);
  const bonus = lootRoll?.surpriseDrop;
  if (bonus?.talisman) nextTalismans.unshift(bonus.talisman);
  if (bonus?.heroId && bonus.shards) {
    nextSouls[bonus.heroId] = (nextSouls[bonus.heroId] || 0) + bonus.shards;
  }

  const logEntry: BattleLogEntry = {
    id: 'log_' + now,
    timeText,
    title: session.titleText,
    victory: result.victory,
    summary: result.victory
      ? `${session.enemyLordName}部已败 · ${result.durationSec} 秒 · 铜钱 +${formatSpaced(result.rewards.gold)} ${lootRoll?.droppedTalisman?.name || ''} ${bonus?.label || ''}`
      : `与${session.enemyLordName}交锋失利，整军再战！`,
  };

  const nextState: PlayerState = {
    ...prev,
    lordLevel: lordLv,
    lordExp,
    ...spendOrders(prev, result.victory ? session.staminaCost : 0),
    gold: prev.gold + result.rewards.gold,
    wood: prev.wood + result.rewards.wood,
    stone: prev.stone + result.rewards.stone,
    iron: prev.iron + result.rewards.iron,
    food: prev.food + (result.victory ? 450 : 80),
    forgingStones: prev.forgingStones + (lootRoll?.forgingStones ?? 0),
    ingots: prev.ingots + (result.victory ? 30 : 5),
    soulStones: prev.soulStones + (result.victory ? result.rewards.soulStones || 10 : 2),
    expPills: prev.expPills + (result.victory ? result.rewards.expPills || 4 : 1),
    heroSouls: nextSouls,
    talismans: nextTalismans,
    conqueredCityIds: nextConquered,
    siegeCityIds: nextSiege,
    campaignStars: nextCampStars,
    dailyBattleWins: prev.dailyBattleWins + Number(result.victory),
    battleLogs: [logEntry, ...prev.battleLogs].slice(0, 20),
    heroes: nextHeroes,
  };

  return { state: nextState, lootRoll, logEntry };
}
