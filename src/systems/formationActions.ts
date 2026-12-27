import type { FormationSlot, HeroQuality, OwnedHero, PlayerState } from '../types/game';
import { HERO_TEMPLATES } from '../data/heroes';
import { getMaxFormationLimit } from '../state/gameState';

const COLS = 7;
const QUALITY_RANK: Record<HeroQuality, number> = { orange: 4, purple: 3, blue: 2, green: 1 };
const ROW_ORDER = [2, 1, 3, 0, 4];
const cellKey = (r: number, c: number) => `${r}_${c}`;

function getSlotsForMode(state: PlayerState, mode: 'attack' | 'defense', override?: FormationSlot[]): FormationSlot[] {
  if (override) return override;
  return mode === 'defense' ? state.defenseFormation : state.formation;
}

function applySlotsForMode(state: PlayerState, mode: 'attack' | 'defense', nextSlots: FormationSlot[]): PlayerState {
  return mode === 'defense'
    ? { ...state, defenseFormation: nextSlots }
    : { ...state, formation: nextSlots };
}

export type PlaceFormationResult =
  | { ok: true; state: PlayerState; slots: FormationSlot[]; changed: boolean }
  | { ok: false; state: PlayerState; slots: FormationSlot[]; reason: 'formation_full'; message: string };

/** 在指定坐标放置或互换武将 */
export function placeHeroInFormation(
  state: PlayerState,
  params: {
    mode: 'attack' | 'defense';
    heroId: string;
    row: number;
    col: number;
    slots?: FormationSlot[];
  }
): PlaceFormationResult {
  const { mode, heroId, row, col } = params;
  const slots = getSlotsForMode(state, mode, params.slots);
  const maxSlots = getMaxFormationLimit(state);
  const old = slots.find((s) => s.heroId === heroId);
  const other = slots.find((s) => s.row === row && s.col === col)?.heroId;

  if (!old && !other && slots.length >= maxSlots) {
    return {
      ok: false,
      state,
      slots,
      reason: 'formation_full',
      message: '兵团已满，点选阵中武将可替换',
    };
  }
  if (other === heroId) {
    return { ok: true, state, slots, changed: false };
  }

  const next = slots.filter((s) => s.heroId !== heroId && s.heroId !== other);
  if (old && other) {
    next.push({ ...old, heroId: other });
  }
  const finalSlots = [...next, { heroId, row, col }];
  return {
    ok: true,
    changed: true,
    slots: finalSlots,
    state: applySlotsForMode(state, mode, finalSlots),
  };
}

export type RemoveFormationResult =
  | { ok: true; state: PlayerState; slots: FormationSlot[] }
  | { ok: false; state: PlayerState; slots: FormationSlot[]; reason: 'min_one_required'; message: string };

/** 下阵指定武将（至少保留一支兵团） */
export function removeHeroFromFormation(
  state: PlayerState,
  params: {
    mode: 'attack' | 'defense';
    heroId: string;
    slots?: FormationSlot[];
  }
): RemoveFormationResult {
  const { mode, heroId } = params;
  const slots = getSlotsForMode(state, mode, params.slots);
  if (slots.length <= 1) {
    return {
      ok: false,
      state,
      slots,
      reason: 'min_one_required',
      message: '至少保留一支兵团，可点选其他武将替换',
    };
  }
  const finalSlots = slots.filter((s) => s.heroId !== heroId);
  return {
    ok: true,
    slots: finalSlots,
    state: applySlotsForMode(state, mode, finalSlots),
  };
}

/** 一键智能排阵：优先保留已上阵武将，再按品质/等级补齐，并按兵种站位分列 */
export function autoArrangeFormation(
  state: PlayerState,
  params: {
    mode: 'attack' | 'defense';
    slots?: FormationSlot[];
  }
): { state: PlayerState; slots: FormationSlot[] } {
  const { mode } = params;
  const slots = getSlotsForMode(state, mode, params.slots);
  const maxSlots = getMaxFormationLimit(state);
  const deployed = new Set(slots.map((s) => s.heroId));

  const rank = (h: OwnedHero) =>
    QUALITY_RANK[h.awakened ? 'orange' : HERO_TEMPLATES[h.templateId].quality];
  const ranked = Object.values(state.heroes)
    .filter((h) => HERO_TEMPLATES[h.templateId])
    .sort((a, b) => rank(b) - rank(a) || b.level - a.level);

  const picked = [...ranked]
    .sort((a, b) => Number(deployed.has(b.templateId)) - Number(deployed.has(a.templateId)))
    .slice(0, maxSlots);

  const frontColumn = (h: OwnedHero) => {
    const cat = HERO_TEMPLATES[h.templateId].category;
    return ['shield', 'infantry', 'spear'].includes(cat) ? 0 : cat === 'cavalry' ? 1 : 2;
  };

  const taken = new Set<string>();
  const next: FormationSlot[] = [];
  for (const h of picked.sort((a, b) => frontColumn(a) - frontColumn(b))) {
    const start = frontColumn(h);
    for (let i = 0; i < COLS; i++) {
      const col = (start + i) % COLS;
      const row = ROW_ORDER.find((r) => !taken.has(cellKey(r, col)));
      if (row === undefined) continue;
      taken.add(cellKey(row, col));
      next.push({ heroId: h.templateId, row, col });
      break;
    }
  }

  return {
    slots: next,
    state: applySlotsForMode(state, mode, next),
  };
}
