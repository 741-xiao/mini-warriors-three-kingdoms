import { useEffect, useRef } from 'react';
import { Maximize, Minimize, Volume2, VolumeX } from 'lucide-react';
import { desktop } from '../../desktop';
import type { PlayerState } from '../../types/game';
import { IconCoin, IconIngot, IconIron, IconStamina, IconStone, IconWood } from './SvgIcons';
import { soundEngine } from '../../audio/soundEngine';
import { getLordExpToNextLevel } from '../../state/gameState';

export const formatSpacedNumber = (n: number) => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

type Panel = 'profile' | 'mail' | 'heroes' | 'attack' | 'duel' | 'campaign';
type Emblem = Exclude<Panel, 'profile'> | 'world' | 'city';
interface HudProps {
  playerState: PlayerState;
  scene: 'world' | 'city';
  attackPower: number;
  onOpen: (panel: Panel) => void;
  onToggleScene: () => void;
  onMute: () => void;
}

function Crest({kind}: {kind: Emblem}) {
  return <svg viewBox="0 0 64 64" className="seal-art" aria-hidden="true">
    <g stroke="#34190c" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'mail' && <g transform="rotate(-13 32 32)">
        <rect x="7" y="15" width="50" height="34" rx="4" fill="#e3a555"/>
        <path d="M8 47L29 28H35L56 47Z" fill="#ffe4a2"/>
        <path d="M7 17L29 35Q32 37 35 35L57 17Z" fill="#fff5be"/>
        <circle cx="32" cy="33" r="7" fill="#d63419"/><path d="M30 31h4v4h-4z" stroke="#ffda67" fill="none" strokeWidth="1.6"/>
      </g>}
      {kind === 'attack' && <>
        <path d="M6 19L39 9L35 24L53 33L10 42Z" fill="#287fc3"/>
        <path d="M11 53L22 10M50 53L42 8" strokeWidth="5"/>
        <path d="M42 10Q27 21 7 13L14 24L5 36Q25 43 47 32Z" fill="#cf3225"/>
        <path d="M14 18Q26 24 42 15M11 33Q25 38 46 28" strokeWidth="2" stroke="#ffc359" fill="none"/>
        <path d="M29 20L36 26L28 34L21 28Z" fill="#ffdf6f" strokeWidth="1.7"/>
        <circle cx="42" cy="8" r="4" fill="#ffdc79"/>
        {[13,26,39,52].map(x=><circle key={x} cx={x} cy={46} r={6} fill="#ffd55f"/>)}
      </>}
      {kind === 'duel' && <>
        <path d="M8 16L26 31L17 43L4 32Z" fill="#5bb7e8" />
        <path d="M56 16L38 31L47 43L60 32Z" fill="#e97952" />
        <path d="M14 9L32 55M50 9L32 55" stroke="#f9e7b1" strokeWidth="5" />
        <circle cx="32" cy="31" r="7" fill="#e8a64d" />
      </>}
      {kind === 'campaign' && <>
        <path d="M9 6L22 9L49 40L42 47L13 18Z" fill="#b7ddee"/><path d="M12 10L44 43" stroke="white" strokeWidth="2"/>
        <path d="M9 55L46 18M55 55L40 40" strokeWidth="7"/><path d="M9 55L46 18M55 55L40 40" stroke="#d84a24" strokeWidth="3"/>
        <path d="M56 5L53 19L22 47L15 40L43 9Z" fill="#faffff"/><path d="M51 11L20 42" stroke="#8cbaca" strokeWidth="3"/>
        <path d="M9 35L26 51L30 47L15 31ZM55 35L38 51L34 47L49 31Z" fill="#ffce52"/>
        <circle cx="33" cy="30" r="6" fill="#f98722"/>
      </>}
      {kind === 'city' && <>
        <path d="M8 49V30H56V49Z" fill="#dbc697"/><path d="M7 49H57M14 38H20M45 40H52" strokeWidth="3"/>
        <path d="M17 32V13H47V32ZM24 50V39A8 8 0 0 1 40 39V50" fill="#b5351c"/>
        {[21,29,37].map(x=><path key={x} d={`M${x} 14v10h4V14`} fill="#ffc859"/>)}
        {[0,11].map(y=><g key={y} transform={`translate(0 ${y})`}><path d="M4 11Q15 14 28 4H36Q49 14 60 11L53 18H11Z" fill="#32636a"/><path d="M8 14H56" stroke="#f0ba4a" strokeWidth="2"/></g>)}
        <path d="M32 36V49" strokeWidth="1.5"/>
      </>}
      {kind === 'world' && <>
        <path d="M9 13Q30 18 52 10L56 46Q31 55 9 47Z" fill="#f7cf80"/>
        <path d="M13 38L25 17L35 31L43 21L55 38Q32 31 13 38" fill="#61966e"/>
        <path d="M17 45Q40 45 32 37T49 31" stroke="#4188aa" strokeWidth="4" fill="none"/>
        <path d="M7 9L5 50L13 52L15 10ZM48 7L53 50L60 48L55 5Z" fill="#d28435"/>
        <path d="M35 31L33 6L51 11L35 18" fill="#d6371d"/>
      </>}
    </g>
    {kind === 'heroes' && (
      <g>
        <defs>
          <clipPath id="hud-hero-clip"><circle cx="32" cy="32" r="27" /></clipPath>
        </defs>
        <circle cx="32" cy="32" r="27" fill="#3a2518" stroke="#e5be6e" strokeWidth="2.2" />
        <image
          href="/assets/heroes/关羽.png"
          x="4"
          y="4"
          width="56"
          height="56"
          preserveAspectRatio="xMidYMid meet"
          clipPath="url(#hud-hero-clip)"
        />
      </g>
    )}
  </svg>;
}

export function FloatingHud({ playerState:s, scene, attackPower, onOpen, onToggleScene, onMute }: HudProps) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!desktop) return;
    function shortcut(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || event.isComposing || !/^[1-5]$/.test(event.key) || document.querySelector('[role="dialog"]')) return;
      nav.current?.querySelectorAll('button')[Number(event.key) - 1]?.click();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const resources = [
    [IconStamina, '军令', s.stamina + '/' + s.maxStamina],
    [IconCoin, '铜钱', s.gold], [IconWood, '木材', s.wood], [IconStone, '石料', s.stone],
    [IconIron, '生铁', s.iron], [IconIngot, '元宝', s.ingots],
  ] as const;
  function open(panel: Panel) { soundEngine.playClick(); onOpen(panel); }
  return <div className="war-hud">
    <header>
      <button className="lord-name" aria-label="主公" onClick={()=>open('profile')}>
        <span className="lord-head">
          <img
            src="/assets/heroes/刘备.png"
            alt=""
            draggable={false}
            style={{
              objectFit: 'contain',
              objectPosition: 'center bottom',
              padding: '2px',
              filter: 'drop-shadow(0 1px 2px rgba(24, 12, 4, 0.6))',
            }}
          />
          <b>{s.lordLevel}</b>
        </span>
        <span>{s.lordName}<small>战力 {formatSpacedNumber(attackPower)}</small>
          <i style={{width: Math.min(100, s.lordExp / getLordExpToNextLevel(s.lordLevel)*100) + '%'}}/></span>
        {(!s.salaryClaimed || (!s.dailyChestClaimed && s.dailyBattleWins >= 10)) && <em/>}
      </button>
      <button className="stock" aria-label="物资" onClick={()=>open('profile')}>
        {resources.map(([Icon,name,value])=><span key={name} title={name}><Icon size={24}/>
          {desktop && <small>{name}</small>}
          {typeof value === 'number' ? value >= 1000000 ? Math.floor(value/10000)+'万' : formatSpacedNumber(value) : value}
        </span>)}
      </button>
      {desktop && <div className="desktop-tools">
        <button aria-label="音效" aria-pressed={!s.muted} title={s.muted ? '开启音效' : '关闭音效'} onClick={onMute}>
          {s.muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}
        </button>
        <button aria-label="切换全屏" title="切换全屏 (F11)" aria-keyshortcuts="F11" onClick={() => desktop?.postMessage('fullscreen')}>
          <Maximize className="enter-screen" size={17}/><Minimize className="exit-screen" size={17}/>
        </button>
      </div>}
    </header>
    <nav ref={nav}>{([['mail','战报'],['heroes','武将'],['attack','布阵'],['duel','单挑'],['campaign','战役']] as const).map(([kind,label],i)=>
      <button key={kind} aria-keyshortcuts={desktop ? String(i+1) : undefined} onClick={()=>open(kind)}>
        <Crest kind={kind}/><strong>{label}</strong>{desktop && <kbd aria-hidden="true">{i+1}</kbd>}
      </button>)}
      <button className="scene-link" aria-keyshortcuts={desktop ? '5' : undefined} onClick={()=>{soundEngine.playClick();onToggleScene()}}>
        <Crest kind={scene === 'city' ? 'world' : 'city'}/><strong>{scene === 'world' ? '主城' : '天下'}</strong>
        {desktop && <kbd aria-hidden="true">5</kbd>}
      </button>
    </nav>
  </div>;
}
