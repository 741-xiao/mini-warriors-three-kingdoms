import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, ScrollText, X } from 'lucide-react';
import { PlayerState, WorldCity } from '../types/game';
import { WORLD_CITIES, WORLD_CITY_MAP } from '../data/worldMap';
import { HERO_TEMPLATES } from '../data/heroes';
import { GIFT_ITEMS } from '../data/triviaAndGifts';
import { getWorldGiftFavorGain, giftWorldCityGeneral } from '../systems/worldActions';
import { HeroAvatar } from './HeroAvatar';
import { soundEngine } from '../audio/soundEngine';
import './WorldMapView.css';

interface WorldMapViewProps {
  playerState: PlayerState;
  onUpdateState: (updater: (prev: PlayerState) => PlayerState) => void;
  onAttackCity: (cityId: string, isSiegeDefend?: boolean) => void;
}

const WIDTH = 2400;
const HEIGHT = 1650;
const HOME = WORLD_CITY_MAP.yingchuan;
const formatAmount = (amount: number) => amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const roads = WORLD_CITIES.flatMap(a => a.neighbors
  .filter(id => id > a.id && WORLD_CITY_MAP[id])
  .map(id => {
    const b = WORLD_CITY_MAP[id];
    const bendX = (a.x + b.x) / 2 + (b.y - a.y) * .1;
    const bendY = (a.y + b.y) / 2 - (b.x - a.x) * .1;
    return { a, b, path: `M${a.x} ${a.y}Q${bendX} ${bendY} ${b.x} ${b.y}` };
  }));

// Shared vector symbols for siege flames on the world map.
function MapSymbols() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <g id="wm-fire">
          <path d="M3 21Q-3 16 4 8L6 12Q10 7 8 0Q19 6 16 13L19 11Q21 21 14 23Z" fill="#ff5717" stroke="#761809"/>
          <path d="M6 21Q4 18 8 14L9 17L13 10Q17 16 13 21Z" fill="#ffe05a"/>
        </g>
      </defs>
    </svg>
  );
}

const Terrain = React.memo(function Terrain({ owned }: { owned: Set<string> }) {
  const routes = ['', '', ''];
  for (const { a, b, path } of roads) {
    routes[Number(owned.has(a.id)) + Number(owned.has(b.id))] += path;
  }
  return (
    <>
      <img className="wm-land" src="/assets/ui/china_3k_map.jpg" alt="" draggable={false}/>
      <svg className="wm-roads" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <defs>
          <g id="wm-pine">
            <ellipse cx="2" cy="0" rx="5" ry="2" fill="#3e3f19" opacity=".55"/>
            <path d="M0 0V-5" stroke="#573916" strokeWidth="1.5"/>
            <path d="M0 -15L-3 -8H-2L-5 -3Q0 -1 5 -3L2 -8H3Z" fill="#385438" stroke="#304625" strokeWidth=".6"/>
            <path d="M0 -15L-3 -8H-2L-5 -3L0 -5Z" fill="#a4b34b"/>
          </g>
          <g id="wm-grove">
            <use href="#wm-pine" transform="translate(-7 -2) scale(.78)"/>
            <use href="#wm-pine" transform="translate(5 -3) scale(.82)"/>
            <use href="#wm-pine" y="2"/>
            <use href="#wm-pine" transform="translate(10 2) scale(.6)"/>
          </g>
          <path id="wm-stream" d="M1042 826C1180 871 1244 848 1288 843C1312 863 1340 830 1390 830S1461 832 1487 821S1532 778 1564 760S1638 716 1673 701M1288 843C1285 733 1385 581 1305 571C1123 546 1143 550 1117 640C1100 702 999 770 940 782M1426 945Q1641 948 1721 871M1016 1167C1075 1067 1092 1113 1152 1060S1238 998 1303 1017S1429 1086 1445 1073Q1453 1021 1471 1029C1499 1034 1540 1088 1578 1054S1651 1014 1656 973S1775 979 1805 992"/>
        </defs>
        <use href="#wm-stream" fill="none" stroke="#559799" strokeWidth="4" opacity=".84"/>
        <use href="#wm-stream" fill="none" stroke="#b3e2d2" strokeDasharray="21 12 6 17" strokeWidth=".9"/>
        <g opacity=".88">
          {[[1272,807],[1310,876],[1336,905],[1327,921],[1379,777],[1406,810],[1459,855],[1437,909],[1507,916],[1540,853],[1586,804],[1626,916],[1291,987],[1405,981],[1568,992],[1227,947],[1379,717],[1512,685],[1160,888],[1444,1124],[1719,770],[1523,1098]].map(([x,y]) =>
            <use key={x + '-' + y} href="#wm-grove" x={x} y={y}/>)}
        </g>
        <g fill="none" strokeLinecap="round">
          <path d={routes[0]} stroke="#392716" strokeOpacity=".45" strokeWidth="1.8" strokeDasharray="1.5 3.8"/>
          <path d={routes[0]} stroke="#fff3c9" strokeOpacity=".62" strokeWidth="1.3" strokeDasharray="1.5 3.8"/>
          <path d={routes[1] + routes[2]} stroke="#452a0f" strokeWidth="4" strokeOpacity=".64"/>
          <path d={routes[1]} stroke="#ffdb73" strokeWidth="2.7"/>
          <path d={routes[1]} stroke="#fff9d5" strokeWidth="1.6" strokeDasharray="4 5"/>
          <path d={routes[2]} stroke="#b1ebf3" strokeWidth="2.4"/>
        </g>
      </svg>
    </>
  );
});

type Point = { x: number; y: number };
type Camera = Point & { scale: number };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const defaultScale = (h: number) => clamp((h - 192) / 125, 1.17, 2.7);

// Keep the camera across the unmount that occurs when entering formation/battle.
let lastFocus: WorldCity = HOME;
function useMapCamera() {
  const surface = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, scale: 0 });
  const size = useRef({ w: 0, h: 0 });
  const touches = useRef(new Map<number, Point>());
  const origin = useRef<Point | null>(null);
  const dragged = useRef(false);

  function place(x: number, y: number, scale: number) {
    const el = board.current;
    if (!el) return;
    const { w, h } = size.current;
    // Extra room at the southern edge lets the island be dragged above the HUD.
    x = clamp(x, w - WIDTH * scale, 0);
    y = clamp(y, h - HEIGHT * scale - 60, 0);
    if (camera.current.scale !== scale) {
      el.style.width = WIDTH * scale + 'px';
      el.style.height = HEIGHT * scale + 'px';
      el.dataset.zoom = scale < .95 ? 'far' : scale < 1.48 ? 'medium' : 'close';
    }
    el.style.transform = `translate3d(${x}px,${y}px,0)`;
    camera.current = { x, y, scale };
  }

  function focus(city: WorldCity) {
    lastFocus = city;
    const { w, h } = size.current;
    const scale = Math.max(defaultScale(h), w / WIDTH, h / HEIGHT);
    place(w / 2 - (city.x + (city === HOME ? 24 : 0)) * scale, h / 2 - 5 - city.y * scale, scale);
  }

  useLayoutEffect(() => {
    const el = surface.current!;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const prev = size.current;
      size.current = { w, h };
      const { x, y, scale } = camera.current;
      if (!scale || prev.w < prev.h) return focus(lastFocus);
      const next = Math.max(scale, w / WIDTH, h / HEIGHT);
      place(w / 2 - (prev.w / 2 - x) * next / scale, h / 2 - (prev.h / 2 - y) * next / scale, next);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function zoom(from: Point, to: Point, factor: number) {
    const { w, h } = size.current;
    const { scale, x, y } = camera.current;
    const next = clamp(scale * factor, Math.max(.72, w / WIDTH, h / HEIGHT), 3.2);
    place(to.x - (from.x - x) * next / scale, to.y - (from.y - y) * next / scale, next);
  }

  function local(e: React.MouseEvent<HTMLDivElement>): Point {
    const bounds = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  }

  function release(e: React.PointerEvent<HTMLDivElement>) {
    touches.current.delete(e.pointerId);
  }

  const handlers: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDown(e) {
      const points = touches.current;
      if (points.size >= 2 || e.button !== 0) return;
      const target = (e.target as Element).closest('button') || e.currentTarget;
      target.setPointerCapture(e.pointerId);
      dragged.current = points.size > 0;
      const point = local(e);
      points.set(e.pointerId, point);
      origin.current = point;
    },
    onPointerMove(e) {
      const points = touches.current;
      const prev = points.get(e.pointerId);
      if (!prev) return;
      const point = local(e);
      if (!dragged.current && origin.current && distance(origin.current, point) < 6) return;
      dragged.current = true;
      points.set(e.pointerId, point);
      if (points.size === 2) {
        const other = [...points.values()].find(p => p !== point)!;
        zoom(mid(prev, other), mid(point, other), distance(point, other) / Math.max(1, distance(prev, other)));
      } else {
        const { x, y, scale } = camera.current;
        place(x + point.x - prev.x, y + point.y - prev.y, scale);
      }
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onClickCapture(e) {
      if (dragged.current && e.detail) e.stopPropagation();
    },
    onWheel(e) {
      const p = local(e);
      zoom(p, p, Math.exp(-clamp(e.deltaY, -180, 180) / 740));
    },
  };
  return { board, surface, handlers, focus };
}

type Panel = 'map' | 'intel' | 'city' | 'visit';
type Intel = '战线' | '军情' | '名城';
const cityName = { normal: '郡县', famous: '名城', capital: '都城' };
const banners = { player: '#1985ca', wei: '#495b85', shu: '#348451', wu: '#c63820', qun: '#a9672e' };

export function WorldMapView({ playerState, onUpdateState, onAttackCity }: WorldMapViewProps) {
  const { board, surface, handlers, focus } = useMapCamera();
  const [panel, setPanel] = useState<Panel>('map');
  const [tab, setTab] = useState<Intel>('战线');
  const [city, setCity] = useState<WorldCity>(HOME);
  const [notice, setNotice] = useState('');
  const { conqueredCityIds, siegeCityIds, heroes, visitedHeroes, gold } = playerState;
  const owned = useMemo(() => new Set(conqueredCityIds), [conqueredCityIds]);
  const besieged = useMemo(() => new Set((siegeCityIds ?? []).filter(id =>
    owned.has(id) && WORLD_CITY_MAP[id]?.enemyFormation.length)), [siegeCityIds, owned]);
  const frontier = useMemo(() => new Set(WORLD_CITIES
    .filter(c => !owned.has(c.id) && c.neighbors.some(n => owned.has(n))).map(c => c.id)), [owned]);
  const list = useMemo(() => WORLD_CITIES.filter(c => tab === '战线' ? frontier.has(c.id)
    : tab === '军情' ? besieged.has(c.id) : c.recruitHeroId && HERO_TEMPLATES[c.recruitHeroId])
    .sort((a,b) => a.level - b.level), [tab, frontier, besieged]);

  const controlled = owned.has(city.id);
  const siege = besieged.has(city.id);
  const attack = frontier.has(city.id);
  const hero = city.recruitHeroId ? HERO_TEMPLATES[city.recruitHeroId] : null;
  const favor = hero ? visitedHeroes[hero.id] || 0 : 0;

  function open(next: Panel) {
    soundEngine.playClick();
    setNotice('');
    setPanel(next);
  }

  React.useEffect(() => {
    if (panel === 'map') return;
    const dismiss = (event: Event) => {
      event.preventDefault();
      setNotice('');
      setPanel(panel === 'visit' ? 'city' : 'map');
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setNotice('');
      setPanel(panel === 'visit' ? 'city' : 'map');
    };
    document.addEventListener('panelback', dismiss, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('panelback', dismiss, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [panel]);

  function select(c: WorldCity) {
    setCity(c);
    focus(c);
    open('city');
  }

  function giftGain(gift: typeof GIFT_ITEMS[number]) {
    return hero ? getWorldGiftFavorGain(playerState, hero.id, gift.id) : 0;
  }

  function give(gift: typeof GIFT_ITEMS[number]) {
    const preview = giftWorldCityGeneral(playerState, { city, gift });
    if (!preview.ok) return;
    soundEngine.playStratagem();
    onUpdateState(prev => giftWorldCityGeneral(prev, { city, gift }).state);
    if (preview.joined) {
      setPanel('city');
      if (preview.notice) setNotice(preview.notice);
    }
  }

  function march() {
    soundEngine.playWarDrum();
    setPanel('map');
    onAttackCity(city.id, siege);
  }

  return (
    <div className="wm">
      <MapSymbols/>
      <div className="wm-surface" ref={surface} {...handlers}>
        <div ref={board} className="wm-board">
          <Terrain owned={owned}/>
          {WORLD_CITIES.map(c => {
            const isOurs = owned.has(c.id);
            const danger = besieged.has(c.id);
            const status = danger ? 'siege' : isOurs ? 'owned' : frontier.has(c.id) ? 'front' : 'locked';
            return (
              <button type="button" key={c.id}
                className={`wm-city wm-${c.type} wm-${status}`} aria-label={c.name}
                style={{ left: c.x / WIDTH * 100 + '%', top: c.y / HEIGHT * 100 + '%',
                  color: banners[isOurs ? 'player' : c.ownerFaction] }}
                onClick={() => select(c)}>
                <img
                  className="wm-city-img"
                  src="/assets/ui/world_city_iso.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                />
                {danger && (
                  <svg className="wm-city-fire" viewBox="0 0 84 72" aria-hidden="true">
                    <use href="#wm-fire" x="4" y="18" />
                    <use href="#wm-fire" x="58" y="24" />
                  </svg>
                )}
                <em className="wm-flag-dot" aria-hidden="true" />
                <span>{c.name}</span>
                {danger && <i>!</i>}
              </button>
            );
          })}
        </div>
      </div>
      <button className="wm-tool wm-intel" aria-label="军情" onClick={() => {
        setTab(besieged.size ? '军情' : '战线');
        open('intel');
      }}>
        <ScrollText size={23}/><span>军情</span>{besieged.size > 0 && <i/>}
      </button>
      <button className="wm-tool wm-center" aria-label="定位颍川" onClick={() => {
        soundEngine.playClick();
        focus(HOME);
      }}>
        <LocateFixed size={24}/><span>归位</span>
      </button>
      {panel !== 'map' && (
        <div className="wm-veil" onClick={e => {
          if (e.target === e.currentTarget) open('map');
        }}>
          <section role="dialog" aria-modal="true" aria-label={panel === 'intel' ? '天下军情' : city.name}
            className={`wm-sheet wm-sheet-${panel}`}>
            <header>
              {panel === 'intel' ? '天下军情' : panel === 'visit' ? `拜访 · ${hero?.name}` : city.name}
              <button className="wm-dismiss" aria-label="关闭" onClick={() => open(panel === 'visit' ? 'city' : 'map')}><X size={23}/></button>
            </header>
            {panel === 'intel' && <>
              <nav>
                {(['战线', '军情', '名城'] as const).map(t =>
                  <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                    {t === '军情' ? '围城' : t}{t === '军情' && besieged.size > 0 ? ` · ${besieged.size}` : ''}
                  </button>)}
              </nav>
              <div className="wm-list mw-scroll" key={tab}>
                {!list.length && <p>{tab === '军情' ? '各城安定，暂无围城。' : '天下已定。'}</p>}
                {list.map(c =>
                  <button key={c.id} onClick={() => select(c)}>
                    <b>{c.name}</b><span>{c.province} · {c.level}级</span>
                    <strong>{tab === '名城' ? HERO_TEMPLATES[c.recruitHeroId!].name : tab === '军情' ? '驰援' : '出征'} ›</strong>
                  </button>)}
              </div>
            </>}
            {panel === 'city' && <>
              <div className="wm-details mw-scroll">
                <div className="wm-summary">
                  <svg viewBox="0 0 84 72" style={{ color: banners[controlled ? 'player' : city.ownerFaction] }}>
                    <use href={city.type === 'normal' ? '#wm-fort' : '#wm-palace'}/>
                  </svg>
                  <div>
                    <b>{city.province} · {cityName[city.type]} · {city.level}级</b>
                    <p>{siege ? '流寇围城，急需驰援' : controlled ? '我军驻守' : `守军  ${city.lordName}  ·  ${city.enemyFormation.length} 队`}</p>
                  </div>
                </div>
                {hero && <div className="wm-hero">
                  <HeroAvatar heroId={hero.id} size={39} showName={false}/>
                  <div><b>{hero.name}</b>
                    <p>{notice || (controlled ? `好感度 ${favor}/100` : '攻占后可拜访')}</p>
                  </div>
                </div>}
                {(siege || attack) && <p className="wm-loot">战利品　铜钱 {formatAmount(city.rewardGold)}　木材 {formatAmount(city.rewardWood)}</p>}
                {!attack && !controlled && <p className="wm-loot">先攻占相邻城池 · {city.neighbors.map(n => WORLD_CITY_MAP[n]?.name).filter(Boolean).slice(0,3).join('、')}</p>}
              </div>
              <footer>
                {siege || attack ? (
                  <button className={siege ? 'mw-btn-red' : 'mw-btn-gold'} onClick={march}>
                    {siege ? '驰援御敌' : '出征'}　军令 {siege ? 6 : 10}
                  </button>
                ) : controlled && hero ? (
                  <button className="mw-btn-gold" onClick={() => open('visit')}>{heroes[hero.id] ? '拜访得将魂' : '拜访名将'}</button>
                ) : (
                  <button className="mw-btn-gold" onClick={() => { setTab('战线'); open('intel'); }}>查看战线</button>
                )}
              </footer>
            </>}
            {panel === 'visit' && hero && <>
              <div className="wm-favor">
                <span>好感度 {favor}/100　铜钱 {formatAmount(gold)}</span>
                <div className="wm-favor-track" aria-hidden="true">
                  <div className="wm-favor-fill" style={{ width: `${Math.min(100, favor)}%` }} />
                </div>
              </div>
              <div className="wm-gifts mw-scroll">
                {GIFT_ITEMS.map(g =>
                  <button key={g.id} disabled={gold < g.costGold} onClick={() => give(g)}>
                    <b>{g.name} +{giftGain(g)}</b>
                    <small>铜钱 {formatAmount(g.costGold)}</small>
                  </button>)}
              </div>
              <p>{gold < GIFT_ITEMS[0].costGold ? '铜钱不足' : heroes[hero.id] ? '好感度满可获得将魂 40 枚' : '好感度满即可招募'}</p>
            </>}
          </section>
        </div>
      )}
    </div>
  );
}

