import React, { useEffect, useRef, useState } from 'react';
import { BaseTroopCategory, BuildingId, PlayerState } from '../types/game';
import {
  BUILDING_LIST, BUILDINGS, getBuildingUpgradeCost, getMaxBaguaPoints, getMaxDeploySlots, getProtectedStorageCap,
} from '../data/buildings';
import { STRATAGEMS } from '../data/stratagems';
import { CATEGORY_LABELS, getTroopsByCategory } from '../data/troops';
import { HERO_TEMPLATES } from '../data/heroes';
import { GACHA_PITY_CONFIG, SQUAD_EXPANSION_TIERS } from '../config/upgradeCost';
import { EQUIP_SYNTHESIS_COSTS } from '../config/appConfig';
import { getCityProductionPerMin, getLordExpToNextLevel, rollRecruitHero } from '../state/gameState';
import {
  createEquipmentInstance, EQUIPMENT_APPEARANCE_IDS, EQUIP_SALVAGE_YIELD, EQUIP_SLOT_LABELS, EquipSlot, getEquipmentAppearanceName, NEXT_EQUIP_QUALITY, QUALITY_TO_STAR,
  WORKSHOP_FORGE_TIERS,
} from '../config/equipment';
import {
  EquipSlotSvg, IconCoin, IconIngot, IconIron, IconStone, IconWood, IconYinYang, StratagemBadgeSvg,
} from './ui/SvgIcons';
import { getOriginalTroopUrl } from '../engine/spriteRenderer';
import { soundEngine } from '../audio/soundEngine';
import { HeroAvatar } from './HeroAvatar';
import './CityView.css';

interface CityViewProps {
  playerState: PlayerState;
  onUpdateState: (updater: (prev: PlayerState) => PlayerState) => void;
}

const placements: Record<BuildingId, [number, number]> = {
  palace: [50, 24],
  starAltar: [20, 29],
  barracks: [79, 28],
  quarry: [9, 46],
  baguaAltar: [22, 49],
  treasury: [35, 45],
  workshop: [33, 64],
  house: [15, 62],
  stratagemHall: [66, 48],
  drumTower: [80, 61],
  postStation: [67, 67],
  ironMine: [90, 48],
  lumberMill: [87, 71],
};

const resources = [
  { key: 'gold', producer: 'house', name: '铜钱', Icon: IconCoin },
  { key: 'wood', producer: 'lumberMill', name: '木材', Icon: IconWood },
  { key: 'stone', producer: 'quarry', name: '青石', Icon: IconStone },
  { key: 'iron', producer: 'ironMine', name: '生铁', Icon: IconIron },
] as const;

const jobs: Partial<Record<BuildingId, string>> = {
  starAltar: '招贤', stratagemHall: '计略', workshop: '打造', barracks: '练兵', treasury: '征收',
  house: '征收', lumberMill: '征收', quarry: '征收', ironMine: '征收',
};

const groups = ['infantry', 'archer', 'cavalry', 'shield', 'spear', 'mage', 'healer', 'horsearcher'] as const;
const slots = Object.keys(EQUIP_SLOT_LABELS) as EquipSlot[];
const recruitment = [
  { name: '广交豪杰', tier: 'common', cost: GACHA_PITY_CONFIG.commonGoldCost, Icon: IconCoin, chance: 6, hero: 'guanping' },
  { name: '招贤纳士', tier: 'fine', cost: GACHA_PITY_CONFIG.fineGoldCost, Icon: IconCoin, chance: 25, hero: 'caiyan' },
  { name: '求贤若渴', tier: 'legend', cost: GACHA_PITY_CONFIG.legendIngotCost, Icon: IconIngot, chance: 72, hero: 'lvbu' },
] as const;

type Props = CityViewProps & { notify: (msg: string) => void };
type BuildingProps = Props & { id: BuildingId };

function buildingEffect(state: PlayerState, id: BuildingId, lv: number): string {
  const b = {...state.buildings, [id]:lv};
  const res = resources.find(r=>r.producer===id);
  if (res) return `${res.name}每分钟 +${getCityProductionPerMin({...state, buildings:b})[res.key]}`;
  switch (id) {
    case 'palace': case 'drumTower': return `最多上阵 ${getMaxDeploySlots(b.palace,b.drumTower)} 将`;
    case 'baguaAltar': case 'stratagemHall': return `八卦点数上限 ${getMaxBaguaPoints(b.stratagemHall,b.baguaAltar)}`;
    case 'treasury': return `每项待收物资上限 ${getProtectedStorageCap(lv)}`;
    case 'postStation': return `军令上限 ${state.maxStamina + (lv-state.buildings.postStation)*10}`;
    case 'barracks': return `兵种最高 ${lv*2} 级`;
    case 'starAltar': return `新将初始 ${Math.min(state.lordLevel,lv+2)} 级`;
    case 'workshop': return `可打造 ${WORKSHOP_FORGE_TIERS.filter(t=>lv>=t.reqWorkshopLv).length} 星装备`;
    default: return '';
  }
}

// Settle output at the old rate before changing production or storage.
function accrued(s: PlayerState, now: number) {
  const perMinute = getCityProductionPerMin(s);
  const minutes = Math.max(0,now-s.lastCollectTime)/60000;
  const cap = getProtectedStorageCap(s.buildings.treasury);
  const result = {...perMinute};
  for (const {key} of resources) result[key] = Math.min(cap,Math.floor(minutes*perMinute[key]));
  return result;
}

function collect(s: PlayerState, now: number) {
  const due = accrued(s,now);
  const next = {...s,lastCollectTime: now};
  for (const {key} of resources) next[key] += due[key];
  return next;
}

function Upgrade({playerState:s, onUpdateState, id, notify}: BuildingProps) {
  const def = BUILDINGS[id];
  const lv = s.buildings[id];
  const max = lv>=def.maxLevel;
  const cost = getBuildingUpgradeCost(id,lv);
  const required = Math.max(def.reqPalaceLv,lv+1);
  const blocked = id!=='palace' && s.buildings.palace<required;
  const earns = id==='treasury'||resources.some(r=>r.producer===id);
  const upgrade = () => {
    const short = resources.find(r=>s[r.key]<cost[r.key]);
    if (short) return notify(`${short.name}不足，先去金库征收`);
    const now = Date.now();
    onUpdateState(prev=>{
      const currentLv = prev.buildings[id];
      const currentCost = getBuildingUpgradeCost(id, currentLv);
      const currentRequired = Math.max(def.reqPalaceLv, currentLv + 1);
      if (
        currentLv >= def.maxLevel ||
        (id !== 'palace' && prev.buildings.palace < currentRequired) ||
        resources.some(({key}) => prev[key] < currentCost[key])
      ) return prev;
      const next = earns ? collect(prev,now) : {...prev};
      for (const {key} of resources) next[key]-=currentCost[key];
      next.buildings = {...next.buildings, [id]:currentLv+1};
      if (id==='postStation') next.maxStamina+=10;
      next.lordExp+=160;
      while (next.lordExp>=getLordExpToNextLevel(next.lordLevel)) {
        next.lordExp-=getLordExpToNextLevel(next.lordLevel);
        next.lordLevel++;
      }
      return next;
    });
    soundEngine.playStratagem();
    notify(`${def.name}已升到 ${lv+1} 级${earns ? '，物资已入库' : ''}`);
  };
  return <div className="town-upgrade">
    <div>
      <div className="town-emblem" aria-hidden="true"><span>{def.name.slice(0, 1)}</span></div>
      <h3>{def.name} · {lv} 级</h3>
      <p>{buildingEffect(s,id,lv)}</p>
    </div>
    {max ? <h3>已满级</h3> : <div>
      <h3>{lv+1} 级 · {buildingEffect(s,id,lv+1)}</h3>
      <div className="town-grid" style={{gridTemplateColumns:'1fr 1fr'}}>
        {resources.map(({key,Icon,name})=><span key={key} className={s[key]<cost[key]?'town-short':''}>
          <Icon size={21}/>{name} {cost[key]}
        </span>)}
      </div>
      <button disabled={blocked} onClick={upgrade}>{blocked ? `需要宫殿 ${required} 级` : '升级建筑'}</button>
    </div>}
  </div>;
}

function Treasury({playerState:s,onUpdateState,notify}: Props) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[]);
  const rates=getCityProductionPerMin(s);
  const due=accrued(s,now);
  return <div className="town-stack">
    <h3>待收物资 · 每项最多 {getProtectedStorageCap(s.buildings.treasury)}</h3>
    <div className="town-grid">
      {resources.map(({key,name,Icon})=><div key={key} className="town-paper">
        <span><Icon size={26}/>{name}</span>
        <h3>{due[key]}</h3><small>每分钟 +{rates[key]}</small>
      </div>)}
    </div>
    <button disabled={!Object.values(due).some(Boolean)} onClick={()=>{
      const time=Date.now();
      onUpdateState(prev=>collect(prev,time));
      setNow(time);
      soundEngine.playStratagem();
      notify('四项物资已入库');
    }}>一键征收</button>
  </div>;
}

function Recruit({playerState:s,onUpdateState,notify}: Props) {
  const [results,setResults]=useState<ReturnType<typeof rollRecruitHero>[]>([]);
  const actionLock=useRef(false);
  useEffect(()=>{ actionLock.current=false; },[s]);
  function recruit(option: typeof recruitment[number], n:number, tickets=false) {
    if (actionLock.current) return;
    const gold = !tickets && option.tier!=='legend' ? option.cost*n : 0;
    const ingots = !tickets && option.tier==='legend' ? n===5 ? 850 : option.cost : 0;
    if (s.gold<gold || s.ingots<ingots || (tickets&&s.recruitTickets<n)) return notify('招募所需物资不足');
    actionLock.current=true;
    const heroes={...s.heroes}, heroSouls={...s.heroSouls};
    const draws: ReturnType<typeof rollRecruitHero>[]=[];
    let pityCounter=s.pityCounter;
    for(let i=0;i<n;i++) {
      const draw=rollRecruitHero(tickets ? GACHA_PITY_CONFIG.ticketTier : option.tier, heroes, pityCounter);
      draws.push(draw);
      pityCounter=draw.nextPityCounter;
      const hero=HERO_TEMPLATES[draw.heroId];
      if(draw.isDuplicate) heroSouls[hero.id]=(heroSouls[hero.id]||0)+draw.soulsGained;
      else heroes[hero.id]={
        templateId:hero.id, level:Math.min(s.lordLevel,s.buildings.starAltar+2), exp:0,
        stars:hero.quality==='purple'?2:1, troopId:hero.defaultTroopId,
        troopLevel:s.troopLevels[hero.category]||1, equipment:{},
      };
    }
    onUpdateState(prev=>{
      if (prev.gold<gold || prev.ingots<ingots || (tickets&&prev.recruitTickets<n)) return prev;
      return {...prev, heroes, heroSouls, pityCounter, gold:prev.gold-gold,
        ingots:prev.ingots-ingots, recruitTickets:prev.recruitTickets-(tickets?n:0)};
    });
    soundEngine.playStratagem();
    setResults(draws);
  }

  if (results.length) return <div className="town-stack">
    <h3>招贤榜</h3>
    <div className="town-grid">{results.map(({heroId,isDuplicate,soulsGained},i)=>
      <div key={i} className="town-paper">
        <HeroAvatar heroId={heroId} size={61}/>
        <b>{isDuplicate ? `将魂 +${soulsGained}` : '新将来投'}</b>
      </div>)}
    </div>
    <button onClick={()=>setResults([])}>收下</button>
  </div>;
  return <div className="town-stack">
    <div className="town-line">
      <b>{Math.max(1,GACHA_PITY_CONFIG.pityThreshold-s.pityCounter)} 次内必得紫将</b>
      <span>招贤券 {s.recruitTickets}</span>
      <button disabled={!s.recruitTickets} onClick={()=>recruit(recruitment[2],1,true)}>用券招募</button>
      {s.recruitTickets>=5&&<button onClick={()=>recruit(recruitment[2],5,true)}>用券五连</button>}
    </div>
    <div className="town-grid">
      {recruitment.map(option=>{
        const {tier,name,Icon,cost,chance,hero}=option;
        return <div key={tier} className="town-paper town-recruit">
          <span><img src={HERO_TEMPLATES[hero].spriteUrl} alt=""/><div><h3>{name}</h3><small>紫将 {chance}%</small></div></span>
          <button onClick={()=>recruit(option,1)}>招募 <Icon size={18}/>{cost}</button>
          <button className="town-red" onClick={()=>recruit(option,5)}>五连 <Icon size={18}/>{tier==='legend'?850:5*cost}</button>
        </div>;
      })}
    </div>
  </div>;
}

function Barracks({playerState:s,onUpdateState,notify}: Props) {
  const [cat,setCat]=useState<BaseTroopCategory>('infantry');
  const [index,setIndex]=useState(0);
  const types=getTroopsByCategory(cat);
  const troop=types[index];
  const lvl=s.troopLevels[cat]||1;
  const cost=Math.round(3500*Math.pow(1.48,lvl-1));
  const next=SQUAD_EXPANSION_TIERS[s.squadSizeTechLv+1];
  const locked=s.buildings.barracks<troop.unlockBarracksLv ? `需兵营 ${troop.unlockBarracksLv} 级` :
    s.buildings.palace<(troop.reqPalaceLv||1) ? `需宫殿 ${troop.reqPalaceLv} 级` : '';
  return <div className="town-stack">
    <div className="town-line town-tabs">{groups.map(group=>
      <button key={group} aria-pressed={cat===group} onClick={()=>{setCat(group);setIndex(0);}}>{CATEGORY_LABELS[group].name}</button>
    )}</div>
    <div className="town-line">
      <b>{CATEGORY_LABELS[cat].name} · {lvl} 级</b>
      <button disabled={lvl>=s.buildings.barracks*2} onClick={()=>{
        if(s.gold<cost) return notify('铜钱不足');
        onUpdateState(p=>{
          const currentLv=p.troopLevels[cat]||1;
          const currentCost=Math.round(3500*Math.pow(1.48,currentLv-1));
          if (currentLv>=p.buildings.barracks*2 || p.gold<currentCost) return p;
          return {...p,gold:p.gold-currentCost,troopLevels:{...p.troopLevels,[cat]:currentLv+1}};
        });
        soundEngine.playClick();
        notify(`${CATEGORY_LABELS[cat].name}已升到 ${lvl+1} 级`);
      }}>{lvl>=s.buildings.barracks*2?'操练已满':<>操练 <IconCoin/>{cost}</>}</button>
      {next ? <button onClick={()=>{
        if(s.buildings.palace<next.reqPalaceLv) return notify(`需要宫殿 ${next.reqPalaceLv} 级`);
        if(s.gold<next.costGold||s.food<next.costFood) return notify('铜钱或粮草不足');
        onUpdateState(p=>{
          const currentNext=SQUAD_EXPANSION_TIERS[p.squadSizeTechLv+1];
          if (!currentNext || p.buildings.palace<currentNext.reqPalaceLv ||
              p.gold<currentNext.costGold || p.food<currentNext.costFood) return p;
          return {...p,gold:p.gold-currentNext.costGold,food:p.food-currentNext.costFood,
            squadSizeTechLv:currentNext.level};
        });
        soundEngine.playStratagem();
        notify(`每将现可带 ${next.soldierCount} 兵`);
      }}>扩编至 {next.soldierCount} 兵 <IconCoin/>{next.costGold} · 粮 {next.costFood}</button> : <b>已满编</b>}
    </div>
    <div className="town-grid">{types.map((tr,i)=>
      <button className="town-choice" aria-pressed={index===i} key={tr.id} onClick={()=>setIndex(i)}>
        <img src={getOriginalTroopUrl(tr.category, tr.tier)} alt=""/>
        <div>{tr.name}<br/><small>{s.unlockedTroops.includes(tr.id)?'已解锁':'未解锁'}</small></div>
      </button>
    )}</div>
    <div className="town-line">
      <p>{troop.traitName} · {troop.traitDesc}</p>
      {!s.unlockedTroops.includes(troop.id)&&<button disabled={!!locked} onClick={()=>{
        if(s.gold<troop.upgradeCostGold) return notify('铜钱不足');
        onUpdateState(p=>{
          const currentTroop=getTroopsByCategory(cat)[index];
          if (!currentTroop || p.unlockedTroops.includes(currentTroop.id) || p.gold<currentTroop.upgradeCostGold ||
              p.buildings.barracks<currentTroop.unlockBarracksLv ||
              p.buildings.palace<(currentTroop.reqPalaceLv||1)) return p;
          return {...p,gold:p.gold-currentTroop.upgradeCostGold,
            unlockedTroops:[...p.unlockedTroops,currentTroop.id]};
        });
        soundEngine.playStratagem();
        notify(`已解锁${troop.name}`);
      }}>{locked||<>解锁 <IconCoin/>{troop.upgradeCostGold}</>}</button>}
    </div>
  </div>;
}

function Strategies({playerState:s,onUpdateState,notify}: Props) {
  const [selected,setSelected]=useState(STRATAGEMS[0]);
  const {id,unlockJilueLv}=selected;
  const locked=s.buildings.stratagemHall<unlockJilueLv;
  const carried=s.equippedStratagems.includes(id);
  const level=s.stratagemLevels[id]||1;
  const cost=Math.round(24000*Math.pow(1.75,level-1));
  function toggle() {
    if(carried&&s.equippedStratagems.length<=1) return notify('至少携带一项计略');
    if(!carried&&s.equippedStratagems.length>=4) return notify('已带满四项，先卸下一项');
    onUpdateState(p=>({...p,equippedStratagems:carried?p.equippedStratagems.filter(x=>x!==id):[...p.equippedStratagems,id]}));
  }
  return <div className="town-stack">
    <div className="town-grid">{STRATAGEMS.map(item=>
      <button key={item.id} className="town-choice" aria-pressed={id===item.id} onClick={()=>setSelected(item)}>
        <StratagemBadgeSvg size={37} id={item.id}/>{item.name}
        <small>{s.equippedStratagems.includes(item.id)?'已携带':'　'}</small>
      </button>
    )}</div>
    <h3><IconYinYang/>{selected.cost} · {selected.name} {level} 级</h3>
    <p>{selected.descTemplate(level)}</p>
    {locked?<b>计略府 {unlockJilueLv} 级解锁</b>:<div className="town-line">
      <button onClick={toggle}>{carried?'卸下':'携带'} ({s.equippedStratagems.length}/4)</button>
      <button onClick={()=>{
        if(s.gold<cost) return notify('铜钱不足');
        onUpdateState(p=>{
          const currentLevel=p.stratagemLevels[id]||1;
          const currentCost=Math.round(24000*Math.pow(1.75,currentLevel-1));
          if (p.gold<currentCost) return p;
          return {...p,gold:p.gold-currentCost,
            stratagemLevels:{...p.stratagemLevels,[id]:currentLevel+1}};
        });
        soundEngine.playStratagem();
        notify(`${selected.name}已升到 ${level+1} 级`);
      }}>研习 <IconCoin/>{cost}</button>
    </div>}
  </div>;
}

function Workshop({playerState:s,onUpdateState,notify}: Props) {
  const [tab,setTab]=useState('锻造');
  const [tier,setTier]=useState(WORKSHOP_FORGE_TIERS[0]);
  const [confirm,setConfirm]=useState(-1);
  const actionLock=useRef(false);
  useEffect(()=>{ actionLock.current=false; },[s]);
  function forge(slot:EquipSlot) {
    if (actionLock.current) return;
    if(s.gold<tier.costGold||s.iron<tier.costIron||s.forgingStones<tier.costForgingStones) return notify('打造材料不足');
    actionLock.current=true;
    const quality=Math.random()<tier.critUpgradeChance?NEXT_EQUIP_QUALITY[tier.quality]||tier.quality:tier.quality;
    const eq=createEquipmentInstance(slot,quality);
    onUpdateState(p=>{
      if (p.gold<tier.costGold || p.iron<tier.costIron || p.forgingStones<tier.costForgingStones) return p;
      return {...p,gold:p.gold-tier.costGold,iron:p.iron-tier.costIron,
        forgingStones:p.forgingStones-tier.costForgingStones,equipmentBag:[eq,...p.equipmentBag]};
    });
    soundEngine.playStratagem();
    notify(`获得 ${eq.star}★ ${eq.name} · ${getEquipmentAppearanceName(eq.appearance, eq.quality)}`);
  }
  return <div className="town-stack">
    <div className="town-line town-tabs">
      {['锻造','合成','分解'].map(name=>
        <button key={name} aria-pressed={tab===name} onClick={()=>{setTab(name);setConfirm(-1);}}>{name}</button>
      )}
      <b>锻造石 {s.forgingStones}</b>
    </div>
    {tab==='锻造'?<>
      <div className="town-line town-tabs">{WORKSHOP_FORGE_TIERS.map(t=>
        <button key={t.star} aria-pressed={tier===t} onClick={()=>setTier(t)}>{t.star}★</button>)}
      </div>
      <div className="town-line"><span><IconCoin/>{tier.costGold}</span><span><IconIron/>{tier.costIron}</span><span>锻造石 {tier.costForgingStones}</span><span>外观 {EQUIPMENT_APPEARANCE_IDS.length} 款</span></div>
      {s.buildings.workshop<tier.reqWorkshopLv ? <b>兵工坊 {tier.reqWorkshopLv} 级解锁</b> :
        <div className="town-grid">{slots.map(slot=><button key={slot} onClick={()=>forge(slot)}>
          <EquipSlotSvg slot={slot} equipped quality={tier.quality} size={36}/>{EQUIP_SLOT_LABELS[slot]}
        </button>)}</div>}
    </> : tab==='合成' ? <>
      <p>消耗三件同星、未强化的装备，合成一件随机高星装备。</p>
      <div className="town-grid">{(['green','blue','purple'] as const).map((q,i)=>{
        const pool=s.equipmentBag.filter(item=>item.quality===q&&!item.enhanceLv).slice(0,3);
        const cost=EQUIP_SYNTHESIS_COSTS[q];
        return <div key={q} className="town-paper">
          <b>{i+1}★ 装备 {pool.length}/3</b>
          <small>{pool.map(e=>e.name).join('、')||'暂无材料'}</small>
          <button disabled={pool.length<3||s.gold<cost} onClick={()=>{
            if (actionLock.current) return;
            actionLock.current=true;
            const eq=createEquipmentInstance(slots[Math.floor(Math.random()*slots.length)],NEXT_EQUIP_QUALITY[q]!);
            onUpdateState(p=>{
              const currentPool=p.equipmentBag.filter(item=>item.quality===q&&!item.enhanceLv).slice(0,3);
              if (currentPool.length<3 || p.gold<cost) return p;
              return {...p,gold:p.gold-cost,equipmentBag:[eq,...p.equipmentBag.filter(x=>!currentPool.includes(x))]};
            });
            soundEngine.playStratagem();
            notify(`合成 ${eq.star}★ ${eq.name} · ${getEquipmentAppearanceName(eq.appearance, eq.quality)}`);
          }}>合成 {i+2}★ <IconCoin size={16}/>{cost}</button>
        </div>;
      })}</div>
    </> : s.equipmentBag.length ? s.equipmentBag.map((eq,index)=>{
      const gain=EQUIP_SALVAGE_YIELD[eq.quality];
      return <div className="town-line" key={index}>
        <EquipSlotSvg slot={eq.slot} equipped quality={eq.quality} appearance={eq.appearance} size={34}/> 
        <b>{QUALITY_TO_STAR[eq.quality]}�� {eq.name} · {getEquipmentAppearanceName(eq.appearance, eq.quality)} +{eq.enhanceLv||0}</b>
        <span><IconCoin/>{gain.gold}<IconIron/>{gain.iron} · 锻造石 {gain.forgingStones}</span>
        <button className="town-red" onClick={()=>{
          if(confirm!==index) return setConfirm(index);
          if (actionLock.current) return;
          actionLock.current=true;
          onUpdateState(p=>{
            if (!p.equipmentBag[index]) return p;
            return {...p,gold:p.gold+gain.gold,iron:p.iron+gain.iron,
              forgingStones:p.forgingStones+gain.forgingStones,equipmentBag:p.equipmentBag.filter((_,j)=>index!==j)};
          });
          setConfirm(-1);
          soundEngine.playClick();
          notify(`已分解${eq.name} · ${getEquipmentAppearanceName(eq.appearance, eq.quality)}`);
        }}>{confirm===index?'确认分解':'分解'}</button>
      </div>;
    }) : <p>暂无可分解装备</p>}
  </div>;
}

function BuildingPanel(props: BuildingProps & {close:()=>void}) {
  const {id,playerState:s,close}=props;
  const job=jobs[id];
  const [upgrade,setUpgrade]=useState(!job);
  const Work=id==='barracks'?Barracks:id==='starAltar'?Recruit:id==='workshop'?Workshop:id==='stratagemHall'?Strategies:Treasury;
  React.useLayoutEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};
    const onBack=(event:Event)=>{event.preventDefault(); close();};
    window.addEventListener('keydown',onKey);
    document.addEventListener('panelback',onBack,true);
    return ()=>{
      window.removeEventListener('keydown',onKey);
      document.removeEventListener('panelback',onBack,true);
    };
  },[close]);
  return <div className="town-shade" onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <section role="dialog" aria-modal="true" aria-label={BUILDINGS[id].name} className="town-panel">
      <header>
        <h2>{BUILDINGS[id].name} · {s.buildings[id]} 级</h2>
        {job&&<div className="town-line town-tabs">
          <button aria-pressed={!upgrade} onClick={()=>setUpgrade(false)}>{job}</button>
          <button aria-pressed={upgrade} onClick={()=>setUpgrade(true)}>扩建</button>
        </div>}
        <button className="town-red town-close" aria-label="关闭" onClick={close}>×</button>
      </header>
      <div className="town-wallet">
        {resources.map(({key,Icon})=><span key={key}><Icon size={18}/>{s[key]}</span>)}
        <span><IconIngot size={18}/>{s.ingots}</span>
      </div>
      <div className="town-content" key={String(upgrade)}>
        {upgrade?<Upgrade {...props}/>:<Work {...props}/>}
      </div>
    </section>
  </div>;
}

export const CityView:React.FC<CityViewProps>=(props)=>{
  const [active,setActive]=useState<BuildingId|null>(null);
  const [toast,setToast]=useState('');
  const {buildings,recruitTickets}=props.playerState;
  useEffect(()=>{
    if(!toast)return;
    const timer=window.setTimeout(()=>setToast(''),1650);
    return ()=>clearTimeout(timer);
  },[toast]);
  return <div className="town">
    <img className="town-bg-3d" src="/assets/art/imperial_city_3d.jpg" alt="" aria-hidden="true" />
    <div className="town-stage">
      {BUILDING_LIST.map(({id,name})=>{
        const [x,y]=placements[id];
        return <button className="town-node" key={id} data-building={id}
          style={{left:x+'%',top:y+'%'}} aria-label={name}
          onClick={()=>{soundEngine.playClick();setActive(id);}}>
          <span className="town-pin" aria-hidden="true" />
          <span className="town-plaque">{name}<b>{buildings[id]}</b></span>
          {id==='starAltar'&&recruitTickets>0&&<i>券</i>}
        </button>;
      })}
    </div>
    {active&&<BuildingPanel {...props} id={active} notify={setToast} close={()=>{setActive(null);setToast('');}}/>}
    {toast&&<div className="town-toast" role="status">{toast}</div>}
  </div>;
};
