import type { EquipmentItem, PetId, PlayerState } from '../types/game';
import { HERO_TEMPLATES } from '../data/heroes';
import { TROOPS } from '../data/troops';
import {
  EQUIP_ENHANCE_COST,
  HERO_AWAKEN_COST,
  HERO_LEVEL_COST,
} from '../config/appConfig';
import {
  HERO_SKILL_UPGRADE_CONFIG,
  HERO_STAR_UP_COSTS,
} from '../config/upgradeCost';
import {
  createEquipmentInstance,
  EQUIP_STAR_PROMOTE_COST,
  EquipSlot,
} from '../config/equipment';

function formatSpaced(amount: number): string {
  return Math.floor(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export type HeroActionResult<TExtra = object> =
  | ({ ok: true; state: PlayerState; message?: string } & TExtra)
  | { ok: false; state: PlayerState; reason: string; message?: string };

/** 武将升级（优先消耗经验丹，其次消耗铜钱） */
export function levelUpHero(
  state: PlayerState,
  heroId: string
): HeroActionResult<{ usedPill: boolean; newLevel: number }> {
  const cur = state.heroes[heroId];
  const tpl = HERO_TEMPLATES[heroId];
  if (!cur || !tpl) {
    return { ok: false, state, reason: 'not_found' };
  }
  if (cur.level >= state.lordLevel) {
    return { ok: false, state, reason: 'max_level', message: '武将等级不可超过君主等级' };
  }
  if (state.expPills > 0) {
    const newLevel = cur.level + 1;
    return {
      ok: true,
      usedPill: true,
      newLevel,
      message: `服用九转经验丹，【${tpl.name}】升至 Lv.${newLevel}！`,
      state: {
        ...state,
        expPills: state.expPills - 1,
        heroes: {
          ...state.heroes,
          [heroId]: { ...cur, level: newLevel, exp: 0 },
        },
      },
    };
  }
  const upgradeGoldCost = HERO_LEVEL_COST.getGoldCost(cur.level);
  if (state.gold < upgradeGoldCost) {
    return { ok: false, state, reason: 'insufficient_resources', message: '经验丹与铜钱不足！' };
  }
  const newLevel = cur.level + 1;
  return {
    ok: true,
    usedPill: false,
    newLevel,
    state: {
      ...state,
      gold: state.gold - upgradeGoldCost,
      heroes: {
        ...state.heroes,
        [heroId]: { ...cur, level: newLevel, exp: 0 },
      },
    },
  };
}

/** 专属技能研习升级 */
export function upgradeHeroSkill(
  state: PlayerState,
  heroId: string
): HeroActionResult<{ newSkillLevel: number; bonusPct: number }> {
  const cur = state.heroes[heroId];
  const tpl = HERO_TEMPLATES[heroId];
  if (!cur || !tpl) {
    return { ok: false, state, reason: 'not_found' };
  }
  const curSkillLv = cur.skillLevel || 1;
  if (curSkillLv >= HERO_SKILL_UPGRADE_CONFIG.maxLevel) {
    return { ok: false, state, reason: 'max_level', message: '专属技能已达满级 Lv.15！' };
  }
  const gCost = HERO_SKILL_UPGRADE_CONFIG.getCostGold(curSkillLv);
  const fCost = HERO_SKILL_UPGRADE_CONFIG.getCostFood(curSkillLv);
  if (state.gold < gCost || state.food < fCost) {
    return {
      ok: false,
      state,
      reason: 'insufficient_resources',
      message: `升级技能需 ${formatSpaced(gCost)} 铜钱与 ${fCost} 粮草！`,
    };
  }
  const nextLv = curSkillLv + 1;
  const bonusPct = Math.round((nextLv - 1) * HERO_SKILL_UPGRADE_CONFIG.bonusPerLevel * 100);
  return {
    ok: true,
    newSkillLevel: nextLv,
    bonusPct,
    message: `【${tpl.activeSkill.name}】升至 Lv.${nextLv}（技能威力 +${bonusPct}%）！`,
    state: {
      ...state,
      gold: state.gold - gCost,
      food: state.food - fCost,
      heroes: {
        ...state.heroes,
        [heroId]: { ...cur, skillLevel: nextLv },
      },
    },
  };
}

/** 武将升星 */
export function starUpHero(
  state: PlayerState,
  heroId: string
): HeroActionResult<{ newStars: number }> {
  const cur = state.heroes[heroId];
  const tpl = HERO_TEMPLATES[heroId];
  const cfg = cur ? HERO_STAR_UP_COSTS[cur.stars] : undefined;
  if (!cur || !tpl || cur.stars >= 5 || !cfg) {
    return { ok: false, state, reason: 'max_stars' };
  }
  const souls = state.heroSouls[heroId] || 0;
  if (souls < cfg.shards || state.soulStones < cfg.soulStones || state.gold < cfg.gold) {
    return {
      ok: false,
      state,
      reason: 'insufficient_resources',
      message: `升星需 ${cfg.shards} 同名将魂 + ${cfg.soulStones} 紫色魂石 + ${formatSpaced(cfg.gold)} 铜钱！`,
    };
  }
  const newStars = cur.stars + 1;
  return {
    ok: true,
    newStars,
    message: `将星闪耀！【${tpl.name}】突破至 ${newStars} 星！${cfg.passiveUnlockHint}`,
    state: {
      ...state,
      gold: state.gold - cfg.gold,
      soulStones: state.soulStones - cfg.soulStones,
      heroSouls: {
        ...state.heroSouls,
        [heroId]: souls - cfg.shards,
      },
      heroes: {
        ...state.heroes,
        [heroId]: { ...cur, stars: newStars },
      },
    },
  };
}

/** 紫四星觉醒升无双橙将 */
export function awakenHeroToOrange(
  state: PlayerState,
  heroId: string
): HeroActionResult {
  const cur = state.heroes[heroId];
  const tpl = HERO_TEMPLATES[heroId];
  if (!cur || !tpl) {
    return { ok: false, state, reason: 'not_found' };
  }
  const curSouls = state.heroSouls[heroId] || 0;
  if (state.soulStones < HERO_AWAKEN_COST.soulStones || curSouls < HERO_AWAKEN_COST.heroSouls) {
    return {
      ok: false,
      state,
      reason: 'insufficient_resources',
      message: `觉醒橙将需 ${HERO_AWAKEN_COST.soulStones} 紫色魂石与 ${HERO_AWAKEN_COST.heroSouls} 枚【${tpl.name}】将魂！`,
    };
  }
  const nextUnlocked =
    tpl.exclusiveTroopId && !state.unlockedTroops.includes(tpl.exclusiveTroopId)
      ? [...state.unlockedTroops, tpl.exclusiveTroopId]
      : state.unlockedTroops;
  return {
    ok: true,
    message: `金光贯日！【${tpl.name}】正式觉醒为无双橙将！军团全属性暴涨！`,
    state: {
      ...state,
      soulStones: state.soulStones - HERO_AWAKEN_COST.soulStones,
      heroSouls: {
        ...state.heroSouls,
        [heroId]: curSouls - HERO_AWAKEN_COST.heroSouls,
      },
      unlockedTroops: nextUnlocked,
      heroes: {
        ...state.heroes,
        [heroId]: {
          ...cur,
          awakened: true,
          stars: HERO_AWAKEN_COST.initialOrangeStars,
          troopId: tpl.exclusiveTroopId || cur.troopId,
        },
      },
    },
  };
}

/** 穿戴装备 */
export function equipHeroItem(
  state: PlayerState,
  heroId: string,
  slot: EquipSlot,
  item: EquipmentItem
): HeroActionResult {
  const curHero = state.heroes[heroId];
  const tpl = HERO_TEMPLATES[heroId];
  if (!curHero || !tpl) {
    return { ok: false, state, reason: 'not_found' };
  }
  let index = state.equipmentBag.indexOf(item);
  if (index === -1) {
    index = state.equipmentBag.findIndex((bagItem) => bagItem.id === item.id);
  }
  if (index === -1) {
    return { ok: false, state, reason: 'item_not_in_bag' };
  }
  const prevEquipped = curHero.equipment[slot];
  const nextBag = [...state.equipmentBag];
  const [equipped] = nextBag.splice(index, 1);
  if (prevEquipped) nextBag.push(prevEquipped);
  return {
    ok: true,
    message: `已为【${tpl.name}】穿戴【${equipped.name}】！`,
    state: {
      ...state,
      equipmentBag: nextBag,
      heroes: {
        ...state.heroes,
        [heroId]: {
          ...curHero,
          equipment: { ...curHero.equipment, [slot]: equipped },
        },
      },
    },
  };
}

/** 卸下装备 */
export function unequipHeroItem(
  state: PlayerState,
  heroId: string,
  slot: EquipSlot
): HeroActionResult {
  const curHero = state.heroes[heroId];
  const eq = curHero?.equipment[slot];
  if (!curHero || !eq) {
    return { ok: false, state, reason: 'empty_slot' };
  }
  const nextEq = { ...curHero.equipment };
  delete nextEq[slot];
  return {
    ok: true,
    message: `已卸下【${eq.name}】并存入装备库。`,
    state: {
      ...state,
      equipmentBag: [eq, ...state.equipmentBag],
      heroes: {
        ...state.heroes,
        [heroId]: { ...curHero, equipment: nextEq },
      },
    },
  };
}

/** 强化已穿戴装备 */
/** ����������˭�����ֻ�ͬʱЯ�� 2 ���� */
export function setHeroPets(state: PlayerState, heroId: string, petIds: PetId[]): HeroActionResult {
  const curHero = state.heroes[heroId];
  if (!curHero) return { ok: false, state, reason: 'not_found' };
  const nextPets = Array.from(new Set(petIds)).slice(0, 2);
  return {
    ok: true,
    message: nextPets.length ? `��${nextPets.length} �������˭������` : '�ѽ�������˭������',
    state: { ...state, heroes: { ...state.heroes, [heroId]: { ...curHero, petIds: nextPets } } },
  };
}

export function enhanceHeroEquipment(
  state: PlayerState,
  heroId: string,
  slot: EquipSlot
): HeroActionResult<{ newEnhanceLv: number }> {
  const curHero = state.heroes[heroId];
  const eq = curHero?.equipment[slot];
  if (!curHero || !eq) {
    return { ok: false, state, reason: 'empty_slot' };
  }
  const curEnh = eq.enhanceLv || 0;
  if (curEnh >= EQUIP_ENHANCE_COST.maxLevel) {
    return { ok: false, state, reason: 'max_level', message: '该装备已强化至顶级 +10！' };
  }
  const costGold = EQUIP_ENHANCE_COST.getGoldCost(curEnh);
  if (state.gold < costGold) {
    return {
      ok: false,
      state,
      reason: 'insufficient_gold',
      message: `强化需 ${formatSpaced(costGold)} 铜钱！`,
    };
  }
  const newEnhanceLv = curEnh + 1;
  return {
    ok: true,
    newEnhanceLv,
    message: `【${eq.name}】强化成功 (+${newEnhanceLv})！战力飙升！`,
    state: {
      ...state,
      gold: state.gold - costGold,
      heroes: {
        ...state.heroes,
        [heroId]: {
          ...curHero,
          equipment: {
            ...curHero.equipment,
            [slot]: { ...eq, enhanceLv: newEnhanceLv },
          },
        },
      },
    },
  };
}

/** 已穿戴装备精炼升星 */
export function promoteHeroEquipment(
  state: PlayerState,
  heroId: string,
  slot: EquipSlot,
  rng: () => number = Math.random
): HeroActionResult<{ promoted: EquipmentItem }> {
  const curHero = state.heroes[heroId];
  const eq = curHero?.equipment[slot];
  if (!curHero || !eq || eq.quality === 'orange') {
    return { ok: false, state, reason: 'cannot_promote' };
  }
  const rule = EQUIP_STAR_PROMOTE_COST[eq.quality];
  if (
    state.gold < rule.costGold ||
    state.iron < rule.costIron ||
    (state.forgingStones || 0) < rule.costForgingStones
  ) {
    return {
      ok: false,
      state,
      reason: 'insufficient_resources',
      message: `升星需 ${formatSpaced(rule.costGold)} 铜钱 + ${formatSpaced(rule.costIron)} 生铁 + ${rule.costForgingStones} 锻造石！`,
    };
  }
  const promoted = createEquipmentInstance(slot, rule.nextQuality, eq.enhanceLv || 0, rng, eq.appearance);
  return {
    ok: true,
    promoted,
    message: `神铸升星！进阶为 ${promoted.star}★【${promoted.name}】，套装羁绊大幅增强！`,
    state: {
      ...state,
      gold: state.gold - rule.costGold,
      iron: state.iron - rule.costIron,
      forgingStones: (state.forgingStones || 0) - rule.costForgingStones,
      heroes: {
        ...state.heroes,
        [heroId]: {
          ...curHero,
          equipment: {
            ...curHero.equipment,
            [slot]: promoted,
          },
        },
      },
    },
  };
}

/** 切换或解锁武将统领兵种 */
export function selectHeroTroop(
  state: PlayerState,
  heroId: string,
  troopId: string
): HeroActionResult<{ unlockedNow: boolean }> {
  const curHero = state.heroes[heroId];
  const tdef = TROOPS[troopId];
  if (!curHero || !tdef) {
    return { ok: false, state, reason: 'not_found' };
  }
  const unlocked = state.unlockedTroops.includes(troopId);
  if (!unlocked) {
    if (state.gold < tdef.upgradeCostGold) {
      return { ok: false, state, reason: 'insufficient_gold', message: '铜钱不足' };
    }
    if (state.buildings.barracks < tdef.unlockBarracksLv) {
      return { ok: false, state, reason: 'barracks_locked' };
    }
    return {
      ok: true,
      unlockedNow: true,
      message: '已换为' + tdef.name,
      state: {
        ...state,
        gold: state.gold - tdef.upgradeCostGold,
        unlockedTroops: [...state.unlockedTroops, troopId],
        heroes: {
          ...state.heroes,
          [heroId]: { ...curHero, troopId },
        },
      },
    };
  }
  return {
    ok: true,
    unlockedNow: false,
    message: '已换为' + tdef.name,
    state: {
      ...state,
      heroes: {
        ...state.heroes,
        [heroId]: { ...curHero, troopId },
      },
    },
  };
}

/** 武将佩戴 / 卸下 / 换装暗黑词条兵符 */
export function bindHeroTalisman(
  state: PlayerState,
  heroId: string,
  talismanId: string
): HeroActionResult<{ removed: boolean }> {
  const curHero = state.heroes[heroId];
  const current = state.talismans.find((item) => item.id === talismanId);
  if (!curHero || !current) {
    return { ok: false, state, reason: 'not_found' };
  }
  const removed = current.equippedHeroId === heroId;
  const heroes = { ...state.heroes };
  if (current.equippedHeroId && heroes[current.equippedHeroId]) {
    heroes[current.equippedHeroId] = { ...heroes[current.equippedHeroId], talismanId: undefined };
  }
  heroes[heroId] = { ...heroes[heroId], talismanId: removed ? undefined : talismanId };
  const talismans = state.talismans.map((item) =>
    item.id === talismanId
      ? { ...item, equippedHeroId: removed ? undefined : heroId }
      : item.equippedHeroId === heroId
        ? { ...item, equippedHeroId: undefined }
        : item
  );
  return {
    ok: true,
    removed,
    state: { ...state, heroes, talismans },
  };
}
