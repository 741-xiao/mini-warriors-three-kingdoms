import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { BaseTroopCategory, FormationSlot, HeroQuality, OwnedHero, PlayerState } from '../types/game';
import { HERO_TEMPLATES } from '../data/heroes';
import { CATEGORY_LABELS, getCounterMultiplier, getSquadSoldierCount, TROOPS } from '../data/troops';
import { WORLD_CITY_MAP } from '../data/worldMap';
import type { EnemyUnitSpec } from '../engine/battleEngine';
import { drawTerrain, WORLD_H, WORLD_W } from '../engine/battleTerrain';
import { computeSlotsPower, getMaxFormationLimit, getSquadSizeByTech } from '../state/gameState';
import {
  autoArrangeFormation,
  placeHeroInFormation,
  removeHeroFromFormation,
} from '../systems/formationActions';
import { HeroAvatar, Portrait } from './HeroAvatar';
import { IconCoin, IconIron, IconStone, IconWood, TroopClassGlyph } from './ui/SvgIcons';
import { soundEngine } from '../audio/soundEngine';

interface FormationViewProps {
  mode: 'attack' | 'defense';
  titleText?: string;
  showStarRules?: boolean;
  rewardPreview?: { gold: number; wood: number; stone: number; iron: number };
  playerState: PlayerState;
  slots: FormationSlot[];
  targetCityId: string | null;
  enemySpecs: EnemyUnitSpec[];
  duelMode?: boolean;
  onChangeFormation: (next: FormationSlot[]) => void;
  onStartBattle: () => void;
  onBack: () => void;
}

const ROWS = 5;
const COLS = 7;
const qualityRank: Record<HeroQuality, number> = { orange: 4, purple: 3, blue: 2, green: 1 };
const categories = Object.keys(CATEGORY_LABELS) as BaseTroopCategory[];
const cellKey = (r: number, c: number) => r + '_' + c;

const ARMOR_LABELS: Record<string, string> = {
  heavy: '重甲',
  mail: '锁甲',
  light: '轻甲',
  cloth: '布甲',
};

const WEAPON_LABELS: Record<string, string> = {
  normal: '普通',
  pierce: '穿刺',
  magic: '法术',
  heal: '治疗',
};

const ARMOR_COUNTER_TIP: Record<string, string> = {
  heavy: '法术(策士)强克重甲(150%)',
  mail: '普通(盾/步/矛)强克锁甲(150%)',
  light: '普通(步/矛)克制轻甲(125%)',
  cloth: '穿刺(弓/骑)强克布甲(150%)',
};

type LaneCounter = 'strong' | 'weak' | 'neutral';

function evaluateCounter(myTroopId: string | undefined, enemyTroopId: string | undefined): LaneCounter {
  const myTroop = myTroopId ? TROOPS[myTroopId] : undefined;
  const enemyTroop = enemyTroopId ? TROOPS[enemyTroopId] : undefined;
  if (!myTroop || !enemyTroop) return 'neutral';
  const myMult = getCounterMultiplier(myTroop.weapon, enemyTroop.armor);
  const enemyMult = getCounterMultiplier(enemyTroop.weapon, myTroop.armor);
  if (myMult >= 1.25 && myMult > enemyMult) return 'strong';
  if (myMult <= 0.9 || (enemyMult >= 1.25 && enemyMult > myMult)) return 'weak';
  return 'neutral';
}

const Terrain = React.memo(function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawTerrain(ctx);
  }, []);
  return <canvas ref={ref} width={WORLD_W} height={WORLD_H} aria-hidden style={{position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none'}} />;
});

function Banner({ ally, label }: { ally: boolean; label: string }) {
  return <svg viewBox="0 0 50 110" style={{width:'clamp(30px, 5vw, 56px)', flexShrink:0, filter:'drop-shadow(0 3px 6px rgba(0, 0, 0, 0.45))'}}>
    <path d="M6 10H44V101L25 86L6 101Z" fill={ally ? '#1e4b66' : '#96281c'} stroke="#1a1410" strokeWidth="2.4"/>
    <path d="M10 12H40V93L25 81L10 93Z" stroke="#e8c26b" strokeWidth="1.2" fill="none" strokeOpacity="0.82"/>
    <path d="M14 24L25 19L36 24L25 22Z M14 67L25 72L36 67L25 69Z" fill="#e8c26b" fillOpacity="0.85"/>
    <rect x="2" y="5" width="46" height="7" rx="2.5" fill="#d4a455" stroke="#1a1410" strokeWidth="1.8"/>
    <text x="25" y="55" textAnchor="middle" fontFamily="KaiTi,STKaiti,serif" fontWeight="bold" fontSize="25" fill="#f6efe0">{label}</text>
  </svg>;
}

const rarityBorder: Record<HeroQuality, string> = {
  orange: 'rgba(217, 138, 54, 0.85)',
  purple: 'rgba(155, 107, 199, 0.82)',
  blue: 'rgba(75, 163, 199, 0.8)',
  green: 'rgba(75, 158, 118, 0.78)',
};

const rarityAccent: Record<HeroQuality, string> = {
  orange: '#e8a24a',
  purple: '#b88ae0',
  blue: '#6cbce0',
  green: '#6bc497',
};

type Gesture = { pointerId: number; heroId: string; x: number; y: number; roster: boolean; dragging: boolean };
type Panel = 'filter' | 'details' | null;
const bar: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 'clamp(5px,1vw,14px)', position: 'relative',
  background: 'rgba(18, 15, 13, 0.90)',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
  color: '#f6efe0',
  paddingInline: 'max(7px, var(--safe-area-left)) max(7px, var(--safe-area-right))',
};
const smallButton: React.CSSProperties = {
  padding: '4px 10px', minHeight: 34, whiteSpace: 'nowrap', fontSize: 12, fontWeight: 800,
  borderRadius: 6, cursor: 'pointer',
};
const roundButton: React.CSSProperties = {
  borderRadius: '50%', width: 38, height: 38, border: '1px solid rgba(214, 174, 108, 0.45)', flexShrink: 0,
  background: 'rgba(26, 21, 17, 0.92)', cursor: 'pointer', color: '#e8c26b',
  display: 'grid', placeItems: 'center',
  boxShadow: 'inset 0 1px 0 rgba(245, 224, 176, 0.14), 0 2px 8px rgba(0, 0, 0, 0.45)',
};

export const FormationView: React.FC<FormationViewProps> = ({
  mode, titleText, showStarRules, rewardPreview,
  playerState, slots, targetCityId, enemySpecs, duelMode = false, onChangeFormation, onStartBattle, onBack,
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [troopView, setTroopView] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [inspectedEnemyKey, setInspectedEnemyKey] = useState<string | null>(null);
  const [category, setCategory] = useState<BaseTroopCategory | 'all'>('all');
  const [quality, setQuality] = useState<HeroQuality | 'all'>('all');
  const [message, setMessage] = useState('');
  const gesture = useRef<Gesture | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const playerOnLeft = mode !== 'defense';
  const editing = !duelMode && !targetCityId && !showStarRules && !rewardPreview;
  const maxSlots = duelMode ? 1 : getMaxFormationLimit(playerState);
  const city = targetCityId ? WORLD_CITY_MAP[targetCityId] : null;
  const rewards = rewardPreview || (city && {
    gold: city.rewardGold, wood: city.rewardWood, stone: city.rewardStone, iron: city.rewardIron,
  });
  const title = titleText || (city ? city.name + '之战' : playerOnLeft ? '出征布阵' : '防御布阵');
  const totalPower = useMemo(() => computeSlotsPower(playerState, slots), [playerState, slots]);
  const deployed = useMemo(() => new Set(slots.map(s => s.heroId)), [slots]);
  const deployedMap = useMemo(() => new Map(slots.map(s => [cellKey(s.row, s.col), s.heroId])), [slots]);
  const enemyMap = useMemo(() => new Map(enemySpecs.map(s => [cellKey(s.row, s.col), s])), [enemySpecs]);

  // 每行最前排敌军（col 最小为最靠近中线的前排），用于计算行内兵种克制提示
  const enemyFrontByRow = useMemo(() => {
    const map = new Map<number, EnemyUnitSpec>();
    for (const spec of enemySpecs) {
      const prev = map.get(spec.row);
      if (!prev || spec.col < prev.col) map.set(spec.row, spec);
    }
    return map;
  }, [enemySpecs]);

  // 每行最前排我军，用于在敌军情报浮层中给出本路对阵提示
  const playerFrontByRow = useMemo(() => {
    const map = new Map<number, FormationSlot>();
    for (const slot of slots) {
      const prev = map.get(slot.row);
      if (!prev || slot.col < prev.col) map.set(slot.row, slot);
    }
    return map;
  }, [slots]);

  const inspectedEnemy = inspectedEnemyKey ? enemyMap.get(inspectedEnemyKey) ?? null : null;

  const pool = playerState.heroes;
  useEffect(() => {
    if (!panel && !inspectedEnemyKey) return;
    const dismiss = (event: Event) => {
      event.preventDefault();
      if (panel) setPanel(null);
      else setInspectedEnemyKey(null);
    };
    document.addEventListener('panelback', dismiss, true);
    return () => document.removeEventListener('panelback', dismiss, true);
  }, [panel, inspectedEnemyKey]);

  const ranked = useMemo(() => {
    const rank = (h: OwnedHero) => qualityRank[h.awakened ? 'orange' : HERO_TEMPLATES[h.templateId].quality];
    return Object.values(pool).filter(h => HERO_TEMPLATES[h.templateId]).sort((a, b) => rank(b) - rank(a) || b.level - a.level);
  }, [pool]);
  const roster = ranked.filter(h => {
    const tpl = HERO_TEMPLATES[h.templateId];
    const q = h.awakened ? 'orange' : tpl.quality;
    return (category === 'all' || tpl.category === category) &&
      (quality === 'all' || q === quality || (q === 'orange' && quality === 'purple'));
  });

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 1600);
    return () => window.clearTimeout(timer);
  }, [message]);

  function place(id: string, row: number, col: number) {
    const res = placeHeroInFormation(playerState, { mode, heroId: id, row, col, slots });
    if (!res.ok) {
      setMessage(res.message);
      setSelected(id);
      return;
    }
    setSelected(null);
    if (!res.changed) return;
    onChangeFormation(res.slots);
  }

  function tapCell(row: number, col: number) {
    if (inspectedEnemyKey) setInspectedEnemyKey(null);
    const existing = deployedMap.get(cellKey(row, col));
    if (!selected && !existing) return;
    soundEngine.playClick();
    if (!selected) setSelected(existing!);
    else if (existing === selected) {
      const res = removeHeroFromFormation(playerState, { mode, heroId: selected, slots });
      if (!res.ok) {
        setMessage(res.message);
      } else {
        onChangeFormation(res.slots);
      }
      setSelected(null);
    } else place(selected, row, col);
  }

  function tapEnemyCell(key: string) {
    soundEngine.playClick();
    setInspectedEnemyKey(prev => (prev === key ? null : key));
  }

  function autoArrange() {
    soundEngine.playClick();
    setSelected(null);
    setInspectedEnemyKey(null);
    const { slots: next } = autoArrangeFormation(playerState, { mode, slots });
    onChangeFormation(next);
  }

  function begin(e: React.PointerEvent, heroId: string, fromRoster: boolean) {
    if (!e.isPrimary || e.button !== 0) return;
    gesture.current = { pointerId:e.pointerId, x:e.clientX, y:e.clientY, heroId, roster:fromRoster, dragging:false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: React.PointerEvent) {
    const start = gesture.current;
    if (!start || start.pointerId !== e.pointerId) return;
    if (!start.dragging) {
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (Math.hypot(dx,dy) < 7) return;
      if (start.roster && e.pointerType === 'touch' && dx > dy) return; // 原生横向滚动
      start.dragging = true;
      setDragging(start.heroId);
    }
    if (ghost.current) ghost.current.style.transform = 'translate3d(' + (e.clientX-32) + 'px,' + (e.clientY-65) + 'px,0)';
  }

  function end(e: React.PointerEvent, cancel = false) {
    const start = gesture.current;
    if (!start || start.pointerId !== e.pointerId) return;
    gesture.current = null;
    setDragging(null);
    if (!start.dragging || cancel) return;
    suppressClick.current = true;
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pcell]')?.dataset.pcell;
    if (!key) return;
    soundEngine.playClick();
    const [row, col] = key.split('_').map(Number);
    place(start.heroId, row, col);
  }

  function grid(ally: boolean) {
    const left = playerOnLeft === ally;
    return <div key={ally ? 'player' : 'enemy'} style={{
      display:'grid', gridTemplateColumns:'repeat(7, minmax(0,1fr))', gridTemplateRows:'repeat(5, minmax(0,1fr))',
      flex:'1 1 0', minWidth:0, height:'100%', gap:'clamp(2px,0.45vh,5px)',
    }}>
      {Array.from({length:ROWS*COLS}, (_,i) => {
        const row = Math.floor(i / COLS);
        const col = left ? COLS-1-i%COLS : i%COLS;
        const key = cellKey(row,col);
        const enemy = ally ? undefined : enemyMap.get(key);
        const id = ally ? deployedMap.get(key) : enemy?.heroId;
        const hero = ally && id ? pool[id] : enemy;
        const tpl = id && hero ? HERO_TEMPLATES[id] : undefined;
        const focused = ally && id && (dragging || selected) === id;
        const inspected = !ally && Boolean(enemy) && inspectedEnemyKey === key;
        const active = ally && (selected || dragging);
        const label = tpl ? tpl.name : '空位';
        const count = enemy
          ? getSquadSoldierCount(enemy.level, enemy.level >= 15 ? 3 : enemy.level >= 9 ? 2 : 1, Math.max(1, Math.floor(enemy.level/2)))
          : getSquadSizeByTech(playerState.squadSizeTechLv);
        const laneEnemy = ally ? enemyFrontByRow.get(row) : undefined;
        const myTroopId = ally && hero && tpl ? (hero.troopId || tpl.defaultTroopId) : undefined;
        const laneCounter: LaneCounter =
          ally && myTroopId && laneEnemy
            ? evaluateCounter(myTroopId, laneEnemy.troopId || HERO_TEMPLATES[laneEnemy.heroId]?.defaultTroopId)
            : 'neutral';
        const showCounterBadge =
          ally &&
          laneCounter !== 'neutral' &&
          (troopView || hoveredCell === key || Boolean(focused) || inspectedEnemy?.row === row);
        const canInteract = ally || Boolean(enemy);
        return <button key={key} disabled={!canInteract} data-pcell={ally ? key : undefined}
          aria-label={(ally ? '我军' : '敌军') + (row+1) + '行' + (col+1) + '列 ' + label}
          onPointerDown={ally && id ? e => begin(e,id,false) : undefined}
          onPointerEnter={ally && id ? () => setHoveredCell(key) : undefined}
          onPointerLeave={ally && id ? () => setHoveredCell(prev => (prev === key ? null : prev)) : undefined}
          onClick={ally ? () => tapCell(row,col) : enemy ? () => tapEnemyCell(key) : undefined}
          style={{
            position:'relative', minWidth:0, minHeight:0, cursor:canInteract?'pointer':'default',
            borderRadius:'clamp(4px,1.2vh,8px)', touchAction:'none', appearance:'none',
            border: focused
              ? '1.5px solid #e8c26b'
              : inspected
                ? '1.5px solid #f87171'
                : ally
                  ? id
                    ? '1px solid rgba(214, 174, 108, 0.50)'
                    : '1px solid rgba(214, 174, 108, 0.24)'
                  : enemy
                    ? '1px solid rgba(214, 96, 82, 0.42)'
                    : '1px solid transparent',
            background: focused
              ? 'rgba(232, 194, 107, 0.30)'
              : inspected
                ? 'rgba(194, 62, 43, 0.34)'
                : active
                  ? 'rgba(232, 194, 107, 0.14)'
                  : ally
                    ? id
                      ? 'rgba(18, 15, 13, 0.32)'
                      : 'rgba(18, 15, 13, 0.10)'
                    : enemy
                      ? 'rgba(54, 16, 12, 0.24)'
                      : 'transparent',
            boxShadow: focused
              ? 'inset 0 0 0 1px rgba(246, 239, 224, 0.45), 0 0 10px rgba(232, 194, 107, 0.32)'
              : inspected
                ? 'inset 0 0 0 1px rgba(254, 202, 202, 0.45), 0 0 10px rgba(239, 68, 68, 0.4)'
                : ally && id
                  ? 'inset 0 1px 0 rgba(245, 224, 176, 0.14)'
                  : undefined,
            transition: 'background 0.12s ease, border-color 0.12s ease',
          }}>
          {tpl && hero && <>
            {troopView ? <div style={{
              fontSize:'clamp(10px, 2.8vh, 13px)', lineHeight:1.25, whiteSpace:'nowrap',
              color:'#f6efe0', fontWeight:800, textShadow:'0 1px 2px rgba(0,0,0,0.85)',
            }}>
              {TROOPS[hero.troopId]?.name.slice(0,3) ?? CATEGORY_LABELS[tpl.category].name}
              <div style={{color:'#e8c26b', fontVariantNumeric:'tabular-nums'}}>{count}兵</div>
            </div> : <>
              <div style={{position:'absolute', inset:'-5% 0 5%', pointerEvents:'none', transform:left ? undefined : 'scaleX(-1)'}}>
                <Portrait id={tpl.id} key={tpl.id} />
              </div>
              <span style={{
                position:'absolute', bottom:-1, right:0, fontWeight:800, whiteSpace:'nowrap',
                fontSize:'clamp(10px, 2.4vh, 12px)', lineHeight:1.18, color:'#f6efe0',
                fontVariantNumeric:'tabular-nums',
                padding:'0 3px',
                background: ally ? 'rgba(18, 40, 54, 0.90)' : 'rgba(72, 20, 16, 0.90)',
                border: `1px solid ${ally ? 'rgba(75, 163, 199, 0.65)' : 'rgba(194, 62, 43, 0.68)'}`,
                borderRadius:3,
                boxShadow:'0 1px 3px rgba(0,0,0,0.55)',
              }}>{hero.level}{CATEGORY_LABELS[tpl.category].short}</span>
            </>}
            {showCounterBadge && (
              <span style={{
                position:'absolute', top:-2, left:-2, pointerEvents:'none', zIndex:2,
                fontSize:'clamp(9px, 2vh, 11px)', fontWeight:900, lineHeight:'13px',
                padding:'0 3px', borderRadius:3,
                background: laneCounter === 'strong' ? 'rgba(20, 83, 45, 0.94)' : 'rgba(127, 29, 29, 0.94)',
                border: `1px solid ${laneCounter === 'strong' ? '#4ade80' : '#f87171'}`,
                color: laneCounter === 'strong' ? '#bbf7d0' : '#fecaca',
                boxShadow:'0 1px 3px rgba(0,0,0,0.6)',
              }}>
                {laneCounter === 'strong' ? '克' : '弱'}
              </span>
            )}
          </>}
        </button>;
      })}
    </div>;
  }

  return <div
    onPointerDownCapture={() => { suppressClick.current = false; }}
    onClickCapture={e => { if (suppressClick.current && e.detail) {e.stopPropagation(); suppressClick.current = false;} }}
    onPointerMove={move} onPointerUp={e => end(e)} onPointerCancel={e => end(e,true)}
    onLostPointerCapture={e => end(e,true)}
    style={{position:'relative', width:'100%', height:'100%', display:'flex', flexDirection:'column', background:'#1c2419'}}>
    <header style={{...bar, borderBottom:'1px solid rgba(214, 174, 108, 0.38)', paddingBlock:'max(4px,var(--safe-area-top)) 5px'}}>
      <button aria-label="返回" onClick={onBack} style={{...roundButton, width:36, height:36}}>
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 4L3 12L12 20V15Q18 14 21 20Q23 8 12 9Z" fill="#e8c26b" stroke="#18120c" strokeWidth="1.2"/></svg>
      </button>
      <div style={{fontSize:12, fontWeight:800, whiteSpace:'nowrap', fontVariantNumeric:'tabular-nums', lineHeight:1.3}}>
        <div style={{color:'#d8cbb4'}}>兵团 <span style={{color:'#f6efe0'}}>{slots.length}/{maxSlots}</span></div>
        <div style={{color:'#e8c26b'}}>战力 {totalPower}</div>
      </div>
      <div style={{flex:1, minWidth:0, display:'flex', justifyContent:'center', alignItems:'center', gap:6}}>
        <span style={{
          background:'linear-gradient(90deg, transparent, rgba(146, 36, 24, 0.85) 18%, rgba(146, 36, 24, 0.85) 82%, transparent)',
          padding:'3px 18px',
          fontSize:'clamp(14px, 2.2vw, 19px)', fontWeight:900, letterSpacing:1.5,
          color:'#f6efe0', textShadow:'0 1px 2px rgba(0,0,0,0.8)',
          overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap',
        }}>{title}</span>
        {(showStarRules || rewards) && <button className="mw-btn-gold" style={{
          ...smallButton,
          background:'linear-gradient(180deg, #ebd083 0%, #c9973e 60%, #a37424 100%)',
          border:'1px solid rgba(246, 225, 168, 0.65)',
          boxShadow:'inset 0 1px 0 rgba(255, 248, 220, 0.4), 0 2px 6px rgba(0,0,0,0.4)',
          color:'#221408', textShadow:'none',
        }} onClick={() => setPanel('details')}>
          {showStarRules ? '星级' : '奖励'}
        </button>}
      </div>
      <button onClick={() => setTroopView(!troopView)} style={{
        ...smallButton,
        border: troopView ? '1px solid #e8c26b' : '1px solid rgba(214, 174, 108, 0.42)',
        background: troopView ? 'rgba(52, 38, 20, 0.94)' : 'rgba(28, 23, 19, 0.90)',
        color: troopView ? '#e8c26b' : '#f6efe0',
        boxShadow: troopView
          ? '0 0 0 1px rgba(232, 194, 107, 0.28), inset 0 1px 0 rgba(245, 224, 176, 0.2)'
          : 'inset 0 1px 0 rgba(245, 224, 176, 0.12)',
      }}>{troopView ? '看武将' : '看兵种'}</button>
      <button className="mw-btn-blue" style={{
        ...smallButton,
        background:'linear-gradient(180deg, #2d6f91 0%, #1d4d66 100%)',
        border:'1px solid rgba(114, 196, 230, 0.55)',
        boxShadow:'inset 0 1px 0 rgba(180, 230, 250, 0.25), 0 2px 6px rgba(0,0,0,0.4)',
        color:'#f6efe0', textShadow:'0 1px 2px rgba(0,0,0,0.6)',
      }} onClick={autoArrange}>一键排阵</button>
    </header>

    <div style={{flex:1,minHeight:0, position:'relative',display:'flex', alignItems:'center', justifyContent:'center'}}>
      <Terrain />
      <div style={{position:'relative', display:'flex', alignItems:'center', justifyContent:'center', gap:'clamp(3px,.8vw,12px)',
        width:'100%', maxWidth: editing ? 'min(86vw, 135vh)' : '220vh', height:'100%', paddingBlock:'clamp(4px,2.8vh,28px)',
        paddingInline:'max(2px,var(--safe-area-left)) max(2px,var(--safe-area-right))'}}>
        <Banner ally={playerOnLeft} label={editing ? (playerOnLeft?'后':'前') : '攻'} />
        {editing ? grid(true) : <>{grid(playerOnLeft)}<div style={{width:1, height:'88%', borderLeft:'1.5px dashed rgba(214, 174, 108, 0.45)'}}/>{grid(!playerOnLeft)}</>}
        <Banner ally={!playerOnLeft} label={editing ? (playerOnLeft?'前':'后') : '守'} />
      </div>
      {inspectedEnemy && (() => {
        const eTpl = HERO_TEMPLATES[inspectedEnemy.heroId];
        if (!eTpl) return null;
        const eTroop = TROOPS[inspectedEnemy.troopId] ?? TROOPS[eTpl.defaultTroopId];
        const eCount = getSquadSoldierCount(
          inspectedEnemy.level,
          inspectedEnemy.level >= 15 ? 3 : inspectedEnemy.level >= 9 ? 2 : 1,
          Math.max(1, Math.floor(inspectedEnemy.level / 2)),
        );
        const laneAllySlot = playerFrontByRow.get(inspectedEnemy.row);
        const laneAllyHero = laneAllySlot ? pool[laneAllySlot.heroId] : undefined;
        const laneAllyTpl = laneAllySlot ? HERO_TEMPLATES[laneAllySlot.heroId] : undefined;
        const laneMatchup =
          laneAllyHero && laneAllyTpl && eTroop
            ? evaluateCounter(laneAllyHero.troopId || laneAllyTpl.defaultTroopId, eTroop.id)
            : null;
        return (
          <div
            role="region"
            aria-label="敌军情报"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: 6,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 22,
              width: 'min(420px, calc(100% - 20px))',
              background: 'rgba(18, 14, 12, 0.94)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              border: '1px solid rgba(214, 114, 96, 0.65)',
              borderRadius: 10,
              padding: '7px 10px',
              color: '#f6efe0',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 220, 200, 0.14)',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            <div style={{ flexShrink: 0 }}>
              <HeroAvatar heroId={eTpl.id} size={42} />
            </div>
            <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 900, color: '#fca5a5' }}>{eTpl.name}</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#e8c26b', fontVariantNumeric: 'tabular-nums' }}>
                  Lv.{inspectedEnemy.level}
                </span>
                <span style={{
                  fontSize: 10, fontWeight: 800, padding: '0 5px', borderRadius: 4,
                  background: 'rgba(72, 20, 16, 0.85)', border: '1px solid rgba(194, 62, 43, 0.6)',
                  color: '#f6efe0',
                }}>
                  {eTroop?.name ?? CATEGORY_LABELS[eTpl.category].name} · {eCount}兵
                </span>
                {eTroop && (
                  <span style={{ fontSize: 10, color: '#d8cbb4' }}>
                    {WEAPON_LABELS[eTroop.weapon]}/{ARMOR_LABELS[eTroop.armor]}
                  </span>
                )}
              </div>
              <div style={{
                fontSize: 11, color: '#e6dcc8', marginTop: 2,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>
                <span style={{ color: '#e8c26b', fontWeight: 800 }}>技·{eTpl.activeSkill.name}：</span>
                {eTpl.activeSkill.desc}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, fontSize: 10, flexWrap: 'wrap' }}>
                {eTroop && (
                  <span style={{ color: '#93c5fd', fontWeight: 700 }}>
                    克制：{ARMOR_COUNTER_TIP[eTroop.armor]}
                  </span>
                )}
                {laneAllyTpl && laneMatchup && (
                  <span style={{
                    fontWeight: 800,
                    color: laneMatchup === 'strong' ? '#4ade80' : laneMatchup === 'weak' ? '#f87171' : '#d8cbb4',
                  }}>
                    本路我军({laneAllyTpl.name})：
                    {laneMatchup === 'strong' ? '克制敌军' : laneMatchup === 'weak' ? '处于劣势' : '均势'}
                  </span>
                )}
              </div>
            </div>
            <button
              aria-label="关闭情报"
              onClick={() => setInspectedEnemyKey(null)}
              style={{
                width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                background: 'rgba(34, 26, 22, 0.9)', border: '1px solid rgba(214, 174, 108, 0.45)',
                color: '#e8c26b', fontSize: 15, fontWeight: 800, cursor: 'pointer',
                display: 'grid', placeItems: 'center',
              }}
            >
              ×
            </button>
          </div>
        );
      })()}
      {message && <div role="status" style={{
        position:'absolute', background:'rgba(18, 15, 13, 0.92)', backdropFilter:'blur(8px)',
        color:'#f6efe0', border:'1px solid rgba(214, 174, 108, 0.5)',
        padding:'6px 14px', borderRadius:6, pointerEvents:'none', fontSize:13, fontWeight:700,
        boxShadow:'0 4px 14px rgba(0,0,0,0.5)',
      }}>{message}</div>}
    </div>

    <footer style={{...bar, borderTop:'1px solid rgba(214, 174, 108, 0.38)', paddingBlock:'4px max(5px,var(--safe-area-bottom))'}}>
      <button aria-label="筛选武将" style={{...roundButton, width:46, height:46, fontSize:11, fontWeight:800, gap:0}} onClick={() => setPanel('filter')}>
        <TroopClassGlyph category={category} size={22} />
        {category === 'all' ? '筛选' : CATEGORY_LABELS[category].name}
      </button>
      <div className="desktop-strip" role="group" aria-label="武将名册" style={{flex:1, minWidth:0, display:'flex', alignItems:'center', overflowX:'auto', overflowY:'hidden',
        scrollbarWidth:'none', touchAction:'pan-x', overscrollBehaviorX:'contain', gap:6, padding:'2px 3px'}}>
        {roster.map(h => {
          const tpl = HERO_TEMPLATES[h.templateId];
          const effQual: HeroQuality = h.awakened ? 'orange' : tpl.quality;
          const isSelected = selected === h.templateId;
          const isDeployed = deployed.has(h.templateId);
          const tr = h.troopId ? TROOPS[h.troopId] : null;
          const catShort = tr && tr.tier > 1 ? tr.name.slice(0, 2) : CATEGORY_LABELS[tpl.category].short;
          return <button key={h.templateId} aria-label={tpl.name} aria-pressed={isSelected}
            style={{
              flexShrink:0, cursor:'pointer', touchAction:'pan-x',
              position:'relative', width:58, padding:'3px 3px 4px',
              display:'flex', flexDirection:'column', alignItems:'center', gap:2,
              background: isSelected ? 'rgba(42, 32, 20, 0.96)' : 'rgba(24, 20, 16, 0.92)',
              border: isSelected ? '1.5px solid #e8c26b' : `1px solid ${rarityBorder[effQual]}`,
              borderRadius:8,
              boxShadow: isSelected
                ? '0 0 0 1px rgba(232, 194, 107, 0.35), 0 0 10px rgba(232, 194, 107, 0.35)'
                : 'inset 0 1px 0 rgba(245, 224, 176, 0.12), 0 2px 6px rgba(0,0,0,0.45)',
              transition:'border-color 0.12s ease, background 0.12s ease',
            }}
            onPointerDown={e => begin(e,h.templateId,true)}
            onClick={() => {soundEngine.playClick(); setInspectedEnemyKey(null); setSelected(isSelected ? null : h.templateId);}}>
            <div style={{
              position:'relative', width:38, height:38, borderRadius:'50%', overflow:'hidden',
              background:'radial-gradient(circle at 50% 35%, #3d352d 0%, #1c1814 100%)',
              border:`1.5px solid ${rarityBorder[effQual]}`,
              pointerEvents:'none',
            }}>
              <Portrait id={h.templateId} />
            </div>
            {isDeployed && (
              <span style={{
                position:'absolute', top:2, left:2, pointerEvents:'none',
                fontSize:9, fontWeight:800, lineHeight:'12px', padding:'0 3px',
                borderRadius:3,
                background:'rgba(20, 52, 39, 0.94)',
                border:'1px solid #5bc290',
                color:'#a7f3d0',
              }}>阵</span>
            )}
            <span style={{
              position:'absolute', top:2, right:2, pointerEvents:'none',
              fontSize:9, fontWeight:800, lineHeight:'12px', padding:'0 2px',
              borderRadius:3,
              background:'rgba(14, 12, 10, 0.85)',
              color: rarityAccent[effQual],
              fontVariantNumeric:'tabular-nums',
            }}>{h.level}</span>
            <div style={{
              width:'100%', display:'flex', alignItems:'center', justifyContent:'center', gap:2,
              pointerEvents:'none',
            }}>
              <span style={{
                fontSize:10, fontWeight:800, color:'#f6efe0',
                whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', lineHeight:1.15,
              }}>{tpl.name}</span>
              <span style={{fontSize:9, color:'#c8b99c', flexShrink:0}}>{catShort}</span>
            </div>
          </button>;
        })}
        {!roster.length && <button onClick={() => {setCategory('all');setQuality('all');}} style={{...smallButton,background:'transparent',color:'#e8c26b',border:0}}>暂无武将 · 清除筛选</button>}
      </div>
      <button className={editing ? 'mw-btn-gold' : 'mw-btn-red'} disabled={!slots.length} onClick={() => {
        if (editing && !playerOnLeft) { onBack(); return; }
        if (!editing) soundEngine.playWarDrum();
        onStartBattle();
      }} style={{
        padding:'9px clamp(14px,3vw,34px)', letterSpacing:2.5, fontSize:16, fontWeight:900,
        flexShrink:0, opacity:slots.length ? 1 : 0.45, borderRadius:8,
        background: editing
          ? 'linear-gradient(180deg, #ebd083 0%, #c9973e 60%, #a37424 100%)'
          : 'linear-gradient(180deg, #cf4632 0%, #9c2518 58%, #73180f 100%)',
        border: editing
          ? '1.5px solid rgba(246, 225, 168, 0.75)'
          : '1.5px solid #e8c26b',
        boxShadow: editing
          ? 'inset 0 1px 0 rgba(255, 248, 220, 0.45), 0 3px 10px rgba(0,0,0,0.45)'
          : 'inset 0 1px 0 rgba(255, 224, 178, 0.35), 0 4px 14px rgba(0,0,0,0.52)',
        color: editing ? '#221408' : '#f6efe0',
        textShadow: editing ? 'none' : '0 1px 2px rgba(0,0,0,0.75)',
      }}>
        {editing ? playerOnLeft ? '保存' : '保存城防' : '开战'}
      </button>
    </footer>

    <div ref={ghost} style={{pointerEvents:'none', position:'fixed', top:0, left:0, zIndex:30, opacity:.95}}>
      {dragging && <HeroAvatar heroId={dragging} size={48} />}
    </div>
    {panel && <div style={{
      position:'absolute', inset:0, zIndex:40, display:'grid', placeItems:'center',
      background:'rgba(10, 8, 7, 0.72)', backdropFilter:'blur(4px)', WebkitBackdropFilter:'blur(4px)',
    }}
      onClick={() => setPanel(null)}>
      <div role="dialog" className="mw-wood-modal" style={{
        width:380,
        background:'linear-gradient(180deg, rgba(28, 23, 19, 0.96), rgba(16, 13, 11, 0.98))',
        border:'1.5px solid rgba(214, 174, 108, 0.52)',
        boxShadow:'inset 0 1px 0 rgba(245, 224, 176, 0.16), 0 18px 44px rgba(0,0,0,0.78)',
      }} onClick={e => e.stopPropagation()}>
        <div className="mw-plaque-header" style={{
          background:'linear-gradient(180deg, #2d2219 0%, #19130e 100%)',
          border:'1.5px solid rgba(232, 194, 107, 0.6)',
          color:'#e8c26b', fontWeight:900, letterSpacing:2,
        }}>{panel === 'filter' ? '筛选武将' : '出战详情'}</div>
        <button className="mw-close-circle" aria-label="关闭" onClick={() => setPanel(null)} style={{
          background:'rgba(24, 19, 15, 0.94)', border:'1.5px solid rgba(214, 174, 108, 0.55)',
          color:'#e8c26b', boxShadow:'0 4px 12px rgba(0,0,0,0.6)',
        }}>×</button>
        {panel === 'filter' ? <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6, marginTop:10, maxHeight:'60vh', overflowY:'auto'}}>
          {categories.map(cat => <button key={cat} className={category === cat ? 'mw-btn-gold' : 'mw-btn-blue'}
            onClick={() => setCategory(category === cat ? 'all' : cat)} style={{
              ...smallButton, display:'grid', placeItems:'center',
              background: category === cat ? 'linear-gradient(180deg, #ebd083, #b5832e)' : 'rgba(28, 23, 19, 0.9)',
              border: category === cat ? '1px solid #f6e1a8' : '1px solid rgba(214, 174, 108, 0.36)',
              color: category === cat ? '#221408' : '#f6efe0',
              textShadow: 'none', boxShadow: 'none',
            }}>
            <TroopClassGlyph category={cat} size={20}/>{CATEGORY_LABELS[cat].name}
          </button>)}
          <button className="mw-btn-gold" style={{
            ...smallButton,
            background:'linear-gradient(180deg, #ebd083, #b5832e)',
            border:'1px solid #f6e1a8', color:'#221408', textShadow:'none', boxShadow:'none',
          }} onClick={() => {setCategory('all');setQuality('all');setPanel(null);}}>全部</button>
          {(['green','blue','purple'] as const).map((q,i) => <button key={q} className={quality===q?'mw-btn-gold':'mw-btn-blue'}
            onClick={() => setQuality(quality===q ? 'all' : q)} style={{
              ...smallButton,
              background: quality === q ? 'linear-gradient(180deg, #ebd083, #b5832e)' : 'rgba(28, 23, 19, 0.9)',
              border: quality === q ? '1px solid #f6e1a8' : '1px solid rgba(214, 174, 108, 0.36)',
              color: quality === q ? '#221408' : '#f6efe0',
              textShadow: 'none', boxShadow: 'none',
            }}>{['普通','良将','名将'][i]}</button>)}
        </div> : <div className="mw-parchment-card" style={{
          marginTop:10, padding:12, lineHeight:1.7, fontSize:14, fontWeight:700, maxHeight:'60vh', overflowY:'auto',
          background:'linear-gradient(180deg, #f7f0df 0%, #eadbc0 100%)',
          border:'1px solid rgba(168, 130, 74, 0.48)', color:'#2d1e12',
        }}>
          {showStarRules && <div>★ 战胜敌军<br/>★★ 150 秒内获胜<br/>★★★ 120 秒内获胜</div>}
          {rewards && <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',marginTop:6, fontVariantNumeric:'tabular-nums'}}>
            {[IconCoin,IconWood,IconStone,IconIron].map((Icon,i) => <span key={i} style={{display:'flex',alignItems:'center',gap:5}}>
              <Icon size={18}/>{[rewards.gold,rewards.wood,rewards.stone,rewards.iron][i].toLocaleString()}
            </span>)}
          </div>}
        </div>}
      </div>
    </div>}
  </div>;
};
