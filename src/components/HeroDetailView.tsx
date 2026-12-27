import React, { useMemo, useState } from 'react';
import { EquipmentItem, HeroQuality, OwnedHero, PetId, PlayerState } from '../types/game';
import { FACTION_NAMES, HERO_TEMPLATES, QUALITY_META } from '../data/heroes';
import { HERO_BONDS } from '../config/bonds';
import { getTroopsByCategory, TROOPS } from '../data/troops';
import {
  computeHeroStats,
  getHeroExpToNextLevel,
  getTroopLevelForCategory,
} from '../state/gameState';
import { HeroAvatar, Portrait } from './HeroAvatar';
import { EquipSlotSvg, PetCompanionSvg } from './ui/SvgIcons';
import { formatSpacedNumber } from './ui/FloatingHud';
import { soundEngine } from '../audio/soundEngine';
import {
  HERO_SKILL_UPGRADE_CONFIG,
  HERO_STAR_UP_COSTS,
} from '../config/upgradeCost';
import {
  EQUIP_ENHANCE_COST,
  HERO_AWAKEN_COST,
  HERO_LEVEL_COST,
} from '../config/appConfig';
import {
  computeHeroEquipSetBonuses,
  EQUIP_SLOT_LABELS,
  getEquipmentAppearanceName,
  EQUIP_STAR_PROMOTE_COST,
} from '../config/equipment';
import { TALISMAN_RARITY_META } from '../config/lootTable';
import { PETS, PET_IDS } from '../config/pets';
import { appEventBus } from '../state/GameStore';
import {
  awakenHeroToOrange,
  bindHeroTalisman,
  enhanceHeroEquipment,
  equipHeroItem,
  levelUpHero,
  promoteHeroEquipment,
  selectHeroTroop,
  setHeroPets,
  starUpHero,
  unequipHeroItem,
  upgradeHeroSkill,
} from '../systems/heroActions';

interface HeroDetailViewProps {
  playerState: PlayerState;
  onUpdateState: (updater: (prev: PlayerState) => PlayerState) => void;
  onBack: () => void;
}

export const HeroDetailView: React.FC<HeroDetailViewProps> = ({
  playerState,
  onUpdateState,
  onBack,
}) => {
  const [tab, setTab] = useState(0);
  const ownedList = useMemo(() => {
    const qRank: Record<HeroQuality, number> = { orange: 4, purple: 3, blue: 2, green: 1 };
    return Object.values(playerState.heroes)
      .filter(h => HERO_TEMPLATES[h.templateId])
      .sort((a, b) => {
        const effQa: HeroQuality = a.awakened ? 'orange' : HERO_TEMPLATES[a.templateId].quality;
        const effQb: HeroQuality = b.awakened ? 'orange' : HERO_TEMPLATES[b.templateId].quality;
        if (qRank[effQa] !== qRank[effQb]) return qRank[effQb] - qRank[effQa];
        return b.level - a.level;
      });
  }, [playerState.heroes]);

  const [selectedId, setSelectedId] = useState<string>('zhugeliang');
  const [showAwakenModal, setShowAwakenModal] = useState(false);
  const [activeEquipSlot, setActiveEquipSlot] = useState<'weapon' | 'helmet' | 'armor' | 'boots' | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  React.useEffect(() => {
    function back(event: Event) {
      if (activeEquipSlot) setActiveEquipSlot(null);
      else if (showAwakenModal) setShowAwakenModal(false);
      else return;
      event.preventDefault();
    }
    document.addEventListener('panelback', back, true);
    return () => document.removeEventListener('panelback', back, true);
  }, [activeEquipSlot,showAwakenModal]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 2200);
  };

  const owned: OwnedHero | undefined =
    playerState.heroes[selectedId] || ownedList[0] || Object.values(playerState.heroes)[0];
  if (!owned || !HERO_TEMPLATES[owned.templateId]) return <div className="war-screen">
    <header className="war-header"><h2>武将</h2><button className="mw-btn-red" onClick={onBack}>返回</button></header>
    <p className="paper ledger">暂无武将，可前往主城的将星台招贤。</p>
  </div>;

  const tpl = HERO_TEMPLATES[owned.templateId];
  const troopLv = getTroopLevelForCategory(playerState, tpl.category);
  const troop = TROOPS[owned.troopId] || TROOPS[tpl.defaultTroopId];
  const squadTechLv = playerState.squadSizeTechLv ?? 1;
  const computed = computeHeroStats(
    owned,
    troopLv,
    playerState.legionTechLv || 0,
    squadTechLv,
    playerState
  );
  const expNeed = getHeroExpToNextLevel(owned.level);
  const upgradeGoldCost = HERO_LEVEL_COST.getGoldCost(owned.level);
  const starUpCfg = HERO_STAR_UP_COSTS[owned.stars];
  const awakenStoneCost = HERO_AWAKEN_COST.soulStones;
  const awakenSoulCost = HERO_AWAKEN_COST.heroSouls;
  const curHeroSouls = playerState.heroSouls[owned.templateId] || 0;
  const curSkillLv = owned.skillLevel || 1;
  const skillUpgradeGold = HERO_SKILL_UPGRADE_CONFIG.getCostGold(curSkillLv);
  const skillUpgradeFood = HERO_SKILL_UPGRADE_CONFIG.getCostFood(curSkillLv);
  const deployedSet = new Set(playerState.formation.map((s) => s.heroId));

  // 包含该兵系四阶与该武将专属兵种
  const categoryTroops = getTroopsByCategory(tpl.category).filter(
    (t) => !t.exclusiveHeroes || t.exclusiveHeroes.includes(tpl.id)
  );

  const handleTrainLevel = () => {
    const res = levelUpHero(playerState, owned.templateId);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playClick();
    onUpdateState((prev) => levelUpHero(prev, owned.templateId).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'level' });
    if (res.message) showToast(res.message);
  };

  const handleUpgradeSkill = () => {
    const res = upgradeHeroSkill(playerState, owned.templateId);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playStratagem();
    onUpdateState((prev) => upgradeHeroSkill(prev, owned.templateId).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'skill' });
    if (res.message) showToast(res.message);
  };

  const handleStarOrAwakenClick = () => {
    if (tpl.quality === 'purple' && owned.stars >= 4 && !owned.awakened) {
      soundEngine.playClick();
      setShowAwakenModal(true);
      return;
    }
    const res = starUpHero(playerState, owned.templateId);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playStratagem();
    onUpdateState((prev) => starUpHero(prev, owned.templateId).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'star' });
    if (res.message) showToast(res.message);
  };

  const handleConfirmAwakenOrange = () => {
    const res = awakenHeroToOrange(playerState, owned.templateId);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playStratagem();
    onUpdateState((prev) => awakenHeroToOrange(prev, owned.templateId).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'awaken' });
    setShowAwakenModal(false);
    if (res.message) showToast(res.message);
  };

  const handleEquipItem = (slot: 'weapon' | 'helmet' | 'armor' | 'boots', item: EquipmentItem) => {
    const res = equipHeroItem(playerState, owned.templateId, slot, item);
    if (!res.ok) return;
    soundEngine.playClick();
    onUpdateState((prev) => equipHeroItem(prev, owned.templateId, slot, item).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'equip' });
    if (res.message) showToast(res.message);
  };

  const handleEnhanceEquipped = (slot: 'weapon' | 'helmet' | 'armor' | 'boots') => {
    const res = enhanceHeroEquipment(playerState, owned.templateId, slot);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playStratagem();
    onUpdateState((prev) => enhanceHeroEquipment(prev, owned.templateId, slot).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'enhance' });
    if (res.message) showToast(res.message);
  };

  const handlePromoteEquippedStar = (slot: 'weapon' | 'helmet' | 'armor' | 'boots') => {
    const res = promoteHeroEquipment(playerState, owned.templateId, slot);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    soundEngine.playStratagem();
    onUpdateState((prev) => promoteHeroEquipment(prev, owned.templateId, slot).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'promote' });
    if (res.message) showToast(res.message);
  };

  const handleUnequipSlot = (slot: 'weapon' | 'helmet' | 'armor' | 'boots') => {
    const res = unequipHeroItem(playerState, owned.templateId, slot);
    if (!res.ok) return;
    soundEngine.playClick();
    onUpdateState((prev) => unequipHeroItem(prev, owned.templateId, slot).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'unequip' });
    if (res.message) showToast(res.message);
  };

  const equipSetInfo = computeHeroEquipSetBonuses(owned.equipment);

  const handleTogglePet = (petId: PetId) => {
    const current = owned.petIds || [];
    const next = current.includes(petId)
      ? current.filter((id) => id !== petId)
      : current.length >= 2
      ? [current[1], petId]
      : [...current, petId];
    onUpdateState((prev) => setHeroPets(prev, owned.templateId, next).state);
    soundEngine.playClick();
  };

  const handleSelectTroop = (troopId: string) => {
    const res = selectHeroTroop(playerState, owned.templateId, troopId);
    if (!res.ok) {
      if (res.message) showToast(res.message);
      return;
    }
    if (res.unlockedNow) soundEngine.playStratagem();
    else soundEngine.playClick();
    onUpdateState((prev) => selectHeroTroop(prev, owned.templateId, troopId).state);
    appEventBus.emit('hero:upgraded', { heroId: owned.templateId, action: 'troop' });
    if (res.message) showToast(res.message);
  };

  const slots = Object.keys(EQUIP_SLOT_LABELS) as EquipmentItem['slot'][];
  const slot = activeEquipSlot;
  const eq = slot && owned.equipment[slot];
  const promotion = eq && eq.quality !== 'orange' ? EQUIP_STAR_PROMOTE_COST[eq.quality] : null;
  const stats = [
    ['生命',computed.hp],['攻击',computed.atk],['防御',computed.def],
    ['暴击',computed.crit+'%'],['闪避',computed.dodge+'%'],['攻速',computed.spd],
  ];
  const bindTalisman = (id: string) => {
    onUpdateState((prev) => bindHeroTalisman(prev, tpl.id, id).state);
    appEventBus.emit('hero:upgraded', { heroId: tpl.id, action: 'talisman' });
  };
  const tabs = ['培养','装备','兵种','兵符','宠物','列传'] as const;
  const awaken = tpl.quality==='purple' && owned.stars>=4 && !owned.awakened;
  const effQual: HeroQuality = owned.awakened ? 'orange' : tpl.quality;
  const qMeta = QUALITY_META[effQual];
  const qualityBadgeText = owned.awakened
    ? '觉醒 · 橙'
    : effQual === 'orange'
    ? '橙将'
    : effQual === 'purple'
    ? '紫将'
    : effQual === 'blue'
    ? '蓝将'
    : '绿将';
  const auraColor =
    effQual === 'orange'
      ? 'rgba(249, 115, 22, 0.34)'
      : effQual === 'purple'
      ? 'rgba(196, 77, 255, 0.32)'
      : effQual === 'blue'
      ? 'rgba(59, 158, 255, 0.30)'
      : 'rgba(69, 196, 101, 0.28)';
  const heroBonds = HERO_BONDS.filter((b) => b.heroIds.includes(tpl.id));
  const formatBondBonuses = (b: (typeof HERO_BONDS)[number]) => {
    const parts: string[] = [];
    if (b.bonuses.atkPct) parts.push(`全军攻击 +${b.bonuses.atkPct}%`);
    if (b.bonuses.hpPct) parts.push(`全军生命 +${b.bonuses.hpPct}%`);
    if (b.bonuses.defPct) parts.push(`全军防御 +${b.bonuses.defPct}%`);
    if (b.bonuses.critPct) parts.push(`全军暴击 +${b.bonuses.critPct}%`);
    return parts.join('　');
  };
  return <div className="war-screen heroes-room">
    <style>{`
      @keyframes mwHeroIdleFloat {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-4px) scale(1.015); }
      }
      .mw-hero-idle {
        animation: mwHeroIdleFloat 2.8s ease-in-out infinite;
      }
      @keyframes mwPetFloat0 {
        0%, 100% { transform: translateY(0) rotate(-4deg); }
        50% { transform: translateY(-7px) rotate(4deg); }
      }
      @keyframes mwPetFloat1 {
        0%, 100% { transform: translateY(-2px) rotate(5deg); }
        50% { transform: translateY(6px) rotate(-5deg); }
      }
    `}</style>
    <header className="war-header">
      <h2>武将</h2>
      <span>铜钱 {formatSpacedNumber(playerState.gold)}</span>
      <span>粮草 {formatSpacedNumber(playerState.food)}</span>
      <span>魂石 {playerState.soulStones}</span>
      <button className="mw-btn-red" onClick={onBack}>返回</button>
    </header>
    <section className="general-sheet">
      <div className="general-banner">
        <div className="general-name"><span>{FACTION_NAMES[tpl.faction]}</span> {tpl.name}　{owned.level}级</div>
        <div className="stars mw-stroke-gold">{'★'.repeat(owned.stars)}</div>
        <div
          className="portrait"
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 12px 14px',
            overflow: 'hidden',
          }}
        >
          {/* 品质徽章 */}
          <span
            style={{
              position: 'absolute',
              top: 4,
              right: 4,
              zIndex: 4,
              padding: '2px 8px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#fff8e6',
              background: qMeta.bg,
              border: `1.5px solid ${qMeta.border}`,
              boxShadow: '0 0 0 1px #2b160c, 0 2px 6px rgba(0,0,0,0.55)',
            }}
          >
            {qualityBadgeText}
          </span>
          {/* 品质光环 */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              width: '78%',
              aspectRatio: '1',
              borderRadius: '50%',
              background: `radial-gradient(circle, ${auraColor} 0%, rgba(255,215,120,0.12) 45%, transparent 72%)`,
              pointerEvents: 'none',
            }}
          />
          {/* 脚底阴影底座 */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 10,
              width: '56%',
              height: 16,
              borderRadius: '50%',
              background: 'radial-gradient(ellipse, rgba(0,0,0,0.62) 0%, transparent 72%)',
              pointerEvents: 'none',
            }}
          />
          <div
            className="mw-hero-idle"
            style={{
              position: 'relative',
              zIndex: 2,
              width: '88%',
              height: '92%',
              maxWidth: 210,
              maxHeight: 210,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              filter: `drop-shadow(0 6px 10px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 8px ${auraColor})`,
            }}
          >
            <Portrait id={tpl.id} key={tpl.id} />
          </div>
        </div>
        {(owned.petIds || []).slice(0, 2).map((petId, index) => (
          <div
            key={petId}
            aria-label={`宠物 ${PETS[petId]?.name || petId}`}
            style={{
              position: 'absolute',
              zIndex: 4,
              left: index === 0 ? '3%' : undefined,
              right: index === 1 ? '3%' : undefined,
              top: index === 0 ? '18%' : '40%',
              width: 64,
              height: 64,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: `mwPetFloat${index} ${index ? '3.2s' : '2.7s'} ease-in-out infinite`,
              pointerEvents: 'none',
            }}
          >
            <PetCompanionSvg id={petId} size={58} />
          </div>
        ))}
        <strong className="mw-stroke-text">{troop.name} × {computed.soldierCount}　战力 {computed.power}</strong>
      </div>
      <div className="general-pane">
        <nav>{tabs.map((label,i)=><button key={label} aria-pressed={tab===i}
          onClick={()=>{setTab(i);setActiveEquipSlot(null)}}>{label}</button>)}</nav>
        <div key={tpl.id+'-'+tab} className="paper general-scroll mw-scroll">
          {tab===0 && <>
            <div className="stat-line">{stats.map(([label,n])=><span key={label}>{label} <b>{n}</b></span>)}</div>
            <div className="pay-row">
              <span>经验 {owned.exp}/{expNeed}　{playerState.expPills>0?'经验丹 '+playerState.expPills:'消耗铜钱 '+upgradeGoldCost}</span>
              <button className="mw-btn-gold" onClick={handleTrainLevel}>升级</button>
            </div>
            <div className="pay-row">
              <span>将魂 {curHeroSouls}/{awaken?awakenSoulCost:starUpCfg?.shards ?? '满'}　魂石 {awaken?awakenStoneCost:starUpCfg?.soulStones || 0}
                {!awaken && starUpCfg ? '　铜钱 '+starUpCfg.gold : ''}</span>
              <button className="mw-btn-gold" disabled={!awaken && !starUpCfg} onClick={handleStarOrAwakenClick}>{awaken?'觉醒':starUpCfg?'升星':'已满星'}</button>
            </div>
            <div className="pay-row"><span><b>{tpl.activeSkill.name} · {curSkillLv}级</b><br/>铜钱 {skillUpgradeGold}　粮草 {skillUpgradeFood}</span>
              <button className="mw-btn-gold" onClick={handleUpgradeSkill}>研习</button></div>
            <p>{tpl.activeSkill.desc}</p>
            {tpl.passives.map(passive=><p key={passive.name}><b>{passive.name} · {owned.level>=passive.unlockLv?'已学会':passive.unlockLv+' 级'}</b>　{passive.desc}</p>)}
          </>}
          {tab===1 && <>
            <div className="gear-grid">{slots.map(k=>{
              const item=owned.equipment[k];
              return <button key={k} className="seal-tab" onClick={()=>setActiveEquipSlot(k)}><EquipSlotSvg slot={k} equipped={!!item} quality={item?.quality} appearance={item?.appearance} size={38}/>
                <span>{item?item.name+' · '+getEquipmentAppearanceName(item.appearance, item.quality)+' +'+(item.enhanceLv||0):EQUIP_SLOT_LABELS[k]+' �� ��'}<br/><b>{'★'.repeat(item?.star||0)}</b></span></button>
            })}</div>
            {equipSetInfo.activeSets.map(({set,count,has2,has4})=><p key={set.id}><b>{set.name} {count}/4</b>　{has2?set.twoPieceDesc:''} {has4?set.fourPieceDesc:''}</p>)}
          </>}
          {tab===2 && categoryTroops.map(t=>{
            const active = t.id===owned.troopId;
            const unlocked = playerState.unlockedTroops.includes(t.id);
            const locked = playerState.buildings.barracks<t.unlockBarracksLv ? '需兵营 '+t.unlockBarracksLv+' 级' :
              playerState.buildings.palace<(t.reqPalaceLv||1) ? '需宫殿 '+t.reqPalaceLv+' 级' :
              t.tier===4 && !owned.awakened ? '需觉醒' : '';
            return <div className="pay-row" key={t.id}>
              <span><b>{t.name} · {t.traitName}</b><br/>{t.traitDesc}</span>
              <button className="mw-btn-gold" disabled={active||(!unlocked && !!locked)} onClick={()=>handleSelectTroop(t.id)}>
                {active?'带领中':unlocked?'换兵':locked||'解锁 '+t.upgradeCostGold+' 铜钱'}</button>
            </div>;
          })}
          {tab===3 && <>
            {!playerState.talismans.length && <p>战役胜利有机会获得兵符。</p>}
            {playerState.talismans.map(t=>{
              const wearer=t.equippedHeroId && HERO_TEMPLATES[t.equippedHeroId]?.name;
              return <div className="pay-row" key={t.id}>
                <span><b>{TALISMAN_RARITY_META[t.rarity].name} · {t.name}</b>　{wearer && wearer+'佩戴中'}<br/>{t.affixes.map(a=>a.text).join('　')}</span>
                <button className="mw-btn-gold" onClick={()=>bindTalisman(t.id)}>{t.equippedHeroId===tpl.id?'卸下':wearer?'换给'+tpl.name:'佩戴'}</button>
              </div>;
            })}
          </>}
          {tab===4 && <>
            <h3>宠物伙伴 · {(owned.petIds || []).length}/2</h3>
            <p>选择最多两只宠物，让它们环绕在武将身边。宠物外观独立于装备。</p>
            <div className="town-grid">
              {PET_IDS.map((petId) => {
                const pet = PETS[petId];
                const active = (owned.petIds || []).includes(petId);
                return (
                  <button key={petId} className="seal-tab" aria-pressed={active} onClick={() => handleTogglePet(petId)}>
                    <PetCompanionSvg id={petId} size={42} />
                    <span><b>{pet.name}</b><br/>{pet.subtitle} · {active ? '已出战' : '点击出战'}</span>
                  </button>
                );
              })}
            </div>
          </>}
          {tab===5 && <><h3>{tpl.name} {tpl.courtesyName && '· 字'+tpl.courtesyName}</h3><p>{tpl.bio}</p>
            <p>武力 {tpl.stats.force}　智力 {tpl.stats.intellect}　政治 {tpl.stats.politics}　魅力 {tpl.stats.charm}</p>
            {heroBonds.length > 0 && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(138, 104, 58, 0.28)' }}>
                <h3 style={{ marginBottom: 6 }}>武将羁绊</h3>
                {heroBonds.map((bond) => {
                  const ownedCount = bond.heroIds.filter((hid) => Boolean(playerState.heroes[hid])).length;
                  const active = ownedCount === bond.heroIds.length;
                  return (
                    <div
                      key={bond.id}
                      style={{
                        padding: '7px 10px',
                        marginBottom: 6,
                        borderRadius: 6,
                        background: active
                          ? 'rgba(30, 122, 86, 0.12)'
                          : 'rgba(138, 104, 58, 0.08)',
                        border: active
                          ? '1px solid rgba(30, 122, 86, 0.45)'
                          : '1px solid rgba(138, 104, 58, 0.28)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <b>{bond.name}</b>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 999,
                            color: active ? '#f6efe0' : '#5c4632',
                            background: active ? '#1e7a56' : 'rgba(138, 104, 58, 0.22)',
                          }}
                        >
                          {active ? '已激活' : `未激活 ${ownedCount}/${bond.heroIds.length}`}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#5c4632', marginTop: 2 }}>{bond.subtitle}</div>
                      <div style={{ fontSize: 12, marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {bond.heroIds.map((hid) => {
                          const hasHero = Boolean(playerState.heroes[hid]);
                          const memberName = HERO_TEMPLATES[hid]?.name || hid;
                          return (
                            <span
                              key={hid}
                              style={{
                                padding: '0 6px',
                                borderRadius: 4,
                                fontWeight: 700,
                                background: hasHero ? 'rgba(143, 44, 28, 0.14)' : 'rgba(92, 70, 50, 0.1)',
                                color: hasHero ? '#8f2c1c' : '#8a7a68',
                                border: hasHero ? '1px solid rgba(143, 44, 28, 0.35)' : '1px dashed rgba(92, 70, 50, 0.3)',
                              }}
                            >
                              {memberName}
                            </span>
                          );
                        })}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: active ? '#156343' : '#7a5c3c', marginTop: 4 }}>
                        {formatBondBonuses(bond)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>}
        </div>
      </div>
    </section>
    <div className="roster-strip mw-scroll">
      {ownedList.map(h=><button key={h.templateId} aria-label={HERO_TEMPLATES[h.templateId].name}
        aria-pressed={h.templateId===tpl.id} onClick={()=>{soundEngine.playClick(); setSelectedId(h.templateId)}}>
        <HeroAvatar heroId={h.templateId} level={h.level} troopId={h.troopId} awakened={h.awakened}
          selected={h.templateId===tpl.id} deployed={deployedSet.has(h.templateId)} size={46}/>
      </button>)}
    </div>
    {slot && <div className="war-veil">
      <section role="dialog" aria-label="管理装备" className="paper war-dialog mw-scroll">
        <h3>{EQUIP_SLOT_LABELS[slot]} · {eq?eq.name+' +'+(eq.enhanceLv||0):'未穿戴'}</h3>
        {eq && <>
          <p>强化消耗 {EQUIP_ENHANCE_COST.getGoldCost(eq.enhanceLv||0)} 铜钱</p>
          {promotion && <p>升星消耗 {promotion.costGold} 铜钱　{promotion.costIron} 生铁　{promotion.costForgingStones} 锻造石</p>}
          <div className="item-actions">
            <button className="mw-btn-blue" onClick={()=>handleUnequipSlot(slot)}>卸下</button>
            <button className="mw-btn-gold" disabled={(eq.enhanceLv||0)>=EQUIP_ENHANCE_COST.maxLevel} onClick={()=>handleEnhanceEquipped(slot)}>强化</button>
            <button className="mw-btn-gold" disabled={!promotion} onClick={()=>handlePromoteEquippedStar(slot)}>升星</button>
          </div></>}
        {!playerState.equipmentBag.some(item=>item.slot===slot) && <p>仓库中没有可替换的装备</p>}
        {playerState.equipmentBag.map((item,i)=>item.slot===slot && <div key={i} className="pay-row">
          <EquipSlotSvg slot={item.slot} equipped quality={item.quality} appearance={item.appearance} size={34}/>
          <span>{item.name} · {getEquipmentAppearanceName(item.appearance, item.quality)} +{item.enhanceLv||0} · {'★'.repeat(item.star||1)} · </span>
          <button className="mw-btn-blue" onClick={()=>handleEquipItem(slot,item)}>装备</button>
        </div>)}
        <button className="mw-btn-red" onClick={()=>setActiveEquipSlot(null)}>关闭</button>
      </section>
    </div>}
    {showAwakenModal && <div className="war-veil"><section role="dialog" aria-label="武将觉醒" className="paper war-dialog">
      <h2>{tpl.name} · 觉醒</h2>
      <p>消耗 {awakenSoulCost} 将魂与 {awakenStoneCost} 魂石，晋升为橙色三星武将。</p>
      <div className="item-actions">
        <button className="mw-btn-red" onClick={()=>setShowAwakenModal(false)}>取消</button>
        <button className="mw-btn-gold" onClick={handleConfirmAwakenOrange}>确认觉醒</button>
      </div>
    </section></div>}
    {toast && <div className="war-toast mw-stroke-text" role="status">{toast}</div>}
  </div>;
};
