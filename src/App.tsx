import React, { useEffect, useState } from 'react';
import type { BattleResult } from './types/game';
import {
  computeFormationPower, computeDefensePower,
} from './state/gameState';
import { GameProvider, useGameStore } from './state/GameStore';
import { CAMPAIGN_DIFFICULTY_MULTIPLIERS, DAILY_SALARY_BASE } from './config/appConfig';
import { ActiveBattleSession, settleBattleResult } from './systems/battleSettlement';
import { HERO_TEMPLATES } from './data/heroes';
import { WORLD_CITY_MAP } from './data/worldMap';
import { getLordOfficialRank } from './data/triviaAndGifts';
import { CampaignChapterDef, CampaignDifficulty, CampaignStageDef, scaleCampaignEnemies } from './data/campaigns';
import { preloadHeroSprites } from './engine/spriteRenderer';
import { soundEngine } from './audio/soundEngine';
import { FloatingHud } from './components/ui/FloatingHud';
import { CityView } from './components/CityView';
import { WorldMapView } from './components/WorldMapView';
import { FormationView } from './components/FormationView';
import { BattleView } from './components/BattleView';
import { HeroDetailView } from './components/HeroDetailView';
import { CampaignModal } from './components/CampaignModal';

import { PlayerPanel } from './components/PlayerPanel';
import { useUpdates } from './updates/useUpdates';
import { UpdateDialog } from './updates/UpdateDialog';

type Overlay = 'none' | 'profile' | 'mail' | 'heroes' | 'campaign' | 'duel' | 'formation' | 'attack' | 'defense' | 'battle';

const AppContent: React.FC = () => {
  const { state, dispatchUpdate: handleUpdateState, globalToast, showToast, clearToast, eventBus } = useGameStore();
  const [baseScene, setBaseScene] = useState<'world' | 'city'>('world');
  const [activeOverlay, setActiveOverlay] = useState<Overlay>('none');
  const [session, setSession] = useState<ActiveBattleSession | null>(null);
  const updates = useUpdates(activeOverlay === 'none');
  const close = () => setActiveOverlay('none');
  const backToOrigin = () => setActiveOverlay(session?.context === 'campaign' ? 'campaign' : 'none');

  useEffect(() => {
    preloadHeroSprites();
  }, []);
  useEffect(() => { clearToast(); }, [activeOverlay, baseScene, clearToast]);
  useEffect(() => {
    const resume = () => {
      soundEngine.muted = document.hidden || !!state.muted;
      if (!document.hidden && activeOverlay !== 'battle') handleUpdateState(prev => prev);
    };
    resume();
    const tick = window.setInterval(resume, 15000);
    document.addEventListener('visibilitychange', resume);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [state.muted, activeOverlay, handleUpdateState]);

  useEffect(() => {
    const back = (event: Event) => {
      // 原生返回事件直接派发到 window，同一目标上不能依赖监听器注册顺序。
      // 当前页面先关闭内部弹窗，未处理时再执行场景导航。
      if (!document.dispatchEvent(new Event('panelback', { cancelable: true }))) {
        event.preventDefault();
        return;
      }
      if (activeOverlay === 'none') {
        if (baseScene === 'world') return;
        setBaseScene('world');
      } else if (activeOverlay === 'formation') backToOrigin();
      else if (activeOverlay !== 'battle') close();
      event.preventDefault();
    };
    window.addEventListener('gameback', back);
    return () => window.removeEventListener('gameback', back);
  }, [activeOverlay, baseScene, session]);

  const collectSalary = () => {
    if (state.salaryClaimed) return;
    const rank = getLordOfficialRank(state.lordLevel, state.conqueredCityIds.length);
    handleUpdateState(prev => prev.salaryClaimed ? prev : ({
      ...prev,
      salaryClaimed: true,
      gold: prev.gold + rank.salaryGold,
      ingots: prev.ingots + rank.salaryIngots,
      stamina: Math.min(prev.maxStamina, prev.stamina + DAILY_SALARY_BASE.staminaBonus),
    }));
    soundEngine.playStratagem();
    showToast(`俸禄已领取 · 铜钱 +${rank.salaryGold} · 元宝 +${rank.salaryIngots}`);
  };

  const handleClaimDailyChest = () => {
    if (state.dailyChestClaimed) {
      showToast('今日战功宝箱已领取！');
      return;
    }
    if (state.dailyBattleWins < DAILY_SALARY_BASE.dailyChestReqWins) {
      showToast(`还需获胜 ${DAILY_SALARY_BASE.dailyChestReqWins - state.dailyBattleWins} 场战斗即可开启宝箱（内含120元宝+40升星魂石+黄金虎符×1）！`);
      return;
    }
    soundEngine.playStratagem();
    handleUpdateState((prev) => {
      if (prev.dailyChestClaimed || prev.dailyBattleWins < DAILY_SALARY_BASE.dailyChestReqWins) return prev;
      return {
        ...prev,
        dailyChestClaimed: true,
        ingots: prev.ingots + DAILY_SALARY_BASE.dailyChestRewards.ingots,
        soulStones: prev.soulStones + DAILY_SALARY_BASE.dailyChestRewards.soulStones,
        tigerTallies: prev.tigerTallies + DAILY_SALARY_BASE.dailyChestRewards.tigerTallies,
      };
    });
    showToast('开启日常十胜战功宝箱：元宝 +120 · 升星魂石 +40 · 黄金虎符 +1！');
  };

  /** 1) 大地图攻城 / 驰援解围 */
  const handleLaunchCityBattle = (cid: string, isSiegeDefend = false) => {
    const city = WORLD_CITY_MAP[cid];
    if (!city || !city.enemyFormation.length) return;
    if (state.stamina < (isSiegeDefend ? 6 : 10)) return showToast('军令不足，每 5 分钟恢复 1 枚');
    setSession({
      context: isSiegeDefend ? 'siege_defend' : 'city',
      titleText: isSiegeDefend ? `驰援御敌 · ${city.name}` : `攻城略地 · ${city.name}`,
      cityId: cid,
      enemyLordName: isSiegeDefend ? '围城流寇' : city.lordName,
      enemyLordLevel: city.level,
      playerOnLeft: !isSiegeDefend,
      staminaCost: isSiegeDefend ? 6 : 10,
      showStarRules: false,
      rewards: {
        gold: city.rewardGold,
        wood: city.rewardWood,
        stone: city.rewardStone,
        iron: city.rewardIron,
        soulStones: isSiegeDefend ? 16 : 12,
        expPills: 6,
      },
      enemySpecs: city.enemyFormation,
    });
    setActiveOverlay('formation');
  };

  /** 2) 战役关卡出征 */
  const handleLaunchCampaignStage = (
    chapter: CampaignChapterDef,
    diff: CampaignDifficulty,
    stage: CampaignStageDef
  ) => {
    if (state.stamina < stage.staminaCost) return showToast('军令不足，每 5 分钟恢复 1 枚');
    const mult = CAMPAIGN_DIFFICULTY_MULTIPLIERS[diff];
    setSession({
      context: 'campaign',
      titleText: `${stage.name}`,
      cityId: null,
      enemyLordName: HERO_TEMPLATES[stage.bossHeroId]?.name || chapter.title,
      enemyLordLevel: stage.enemies[0]?.level + (diff === 'elite' ? 5 : diff === 'hard' ? 10 : 0),
      playerOnLeft: true,
      staminaCost: stage.staminaCost,
      showStarRules: true,
      campaignKey: `${chapter.id}_${diff}_${stage.idx}`,
      rewards: {
        gold: Math.round(stage.rewardGold * mult),
        wood: Math.round(stage.rewardWood * mult),
        stone: Math.round(stage.rewardWood * 0.6 * mult),
        iron: Math.round(stage.rewardIron * mult),
        soulStones: Math.round(stage.rewardSoulStones * mult),
        expPills: 6,
      },
      enemySpecs: scaleCampaignEnemies(stage.enemies, diff),
    });
    setActiveOverlay('formation');
  };

  const handleLaunchDuel = () => {
    const firstHero = Object.values(state.heroes).find((hero) => HERO_TEMPLATES[hero.templateId]);
    if (!firstHero) return showToast('当前没有可出战武将');
    setSession({
      context: 'duel',
      titleText: '武将单挑 · 关羽',
      cityId: null,
      enemyLordName: HERO_TEMPLATES['guanyu']?.name || '关羽',
      enemyLordLevel: 8,
      playerOnLeft: true,
      staminaCost: 0,
      showStarRules: false,
      duelHeroId: firstHero.templateId,
      rewards: { gold: 3000, wood: 0, stone: 0, iron: 0, soulStones: 0, expPills: 0 },
      enemySpecs: [{ heroId: 'guanyu', troopId: HERO_TEMPLATES.guanyu.defaultTroopId, level: 8, row: 2, col: 5 }],
    });
    setActiveOverlay('formation');
  };

  const handleBattleFinish = (res: BattleResult) => {
    if (!session) return;
    if (session.context === 'duel') {
      if (res.victory) {
        handleUpdateState((prev) => ({ ...prev, gold: prev.gold + 3000 }));
        showToast('单挑获胜，铜钱 +3000');
      } else {
        showToast('单挑结束');
      }
      setSession(null);
      setActiveOverlay('none');
      return;
    }
    const now = Date.now();
    handleUpdateState((current) => settleBattleResult(current, session, res, Math.random, now).state);
    eventBus.emit('battle:finished', {
      context: session.context,
      victory: res.victory,
      titleText: session.titleText,
      starsEarned: res.starsEarned,
    });
    backToOrigin();
  };

  const defending = activeOverlay === 'defense' || (activeOverlay !== 'attack' && session?.context === 'siege_defend');
  const deployed = defending ? state.defenseFormation : state.formation;
  const editing = activeOverlay === 'attack' || activeOverlay === 'defense';
  if (editing || activeOverlay === 'formation') {
    const target = editing ? null : session;
    const duelMode = target?.context === 'duel';
    const duelSlots = duelMode && target?.duelHeroId ? [{ heroId: target.duelHeroId, row: 2, col: 1 }] : null;
    const formationSlots = duelSlots || deployed;
    const duelState = duelMode ? { ...state, formation: formationSlots } : state;
    const done = () => editing ? close() : backToOrigin();
    return <FormationView mode={defending ? 'defense' : 'attack'} duelMode={duelMode}
      titleText={target?.titleText || (defending ? '城防布阵' : '出战布阵')}
      showStarRules={target?.showStarRules} rewardPreview={duelMode ? undefined : target?.rewards}
      playerState={duelState} slots={formationSlots} targetCityId={target?.cityId ?? null}
      enemySpecs={target?.enemySpecs ?? []}
      onChangeFormation={next => {
        if (duelMode) {
          setSession((current) => current ? { ...current, duelHeroId: next[0]?.heroId || current.duelHeroId } : current);
        } else {
          handleUpdateState(prev => ({ ...prev, [defending ? 'defenseFormation' : 'formation']: next }));
        }
        eventBus.emit('formation:updated', { mode: defending ? 'defense' : 'attack', count: next.length });
      }}
      onStartBattle={() => target ? setActiveOverlay('battle') : done()} onBack={done} />;
  }
  if (activeOverlay === 'battle' && session) {
    const duelFormation = session.context === 'duel' && session.duelHeroId
      ? [{ heroId: session.duelHeroId, row: 2, col: 1 }]
      : null;
    return <BattleView playerState={duelFormation ? { ...state, formation: duelFormation } : defending ? { ...state, formation: deployed } : state}
      cityId={session.cityId} battleTitle={session.titleText} enemyLordName={session.enemyLordName}
      enemyLordLevel={session.enemyLordLevel} playerOnLeft={session.playerOnLeft}
      customRewards={session.rewards} enemySpecs={session.enemySpecs}
      onFinish={handleBattleFinish} onRetreat={() => setActiveOverlay('formation')} />;
  }

  return <>
    {activeOverlay === 'none' && <>
      {baseScene === 'world'
        ? <WorldMapView playerState={state} onUpdateState={handleUpdateState} onAttackCity={handleLaunchCityBattle} />
        : <CityView playerState={state} onUpdateState={handleUpdateState} />}
      <FloatingHud playerState={state} scene={baseScene} attackPower={computeFormationPower(state)}
        onMute={() => handleUpdateState(prev => ({ ...prev, muted: !prev.muted }))}
        onOpen={panel => { if (panel === 'duel') { handleLaunchDuel(); return; } setSession(null); setActiveOverlay(panel); }}
        onToggleScene={() => setBaseScene(baseScene === 'city' ? 'world' : 'city')} />
    </>}
    {activeOverlay === 'heroes' && <HeroDetailView playerState={state} onUpdateState={handleUpdateState} onBack={close} />}
    {activeOverlay === 'campaign' && <CampaignModal playerState={state} onUpdateState={handleUpdateState}
      resumeKey={session?.campaignKey} onLaunchStage={handleLaunchCampaignStage} onShowToast={showToast} onClose={close} />}
    {(activeOverlay === 'profile' || activeOverlay === 'mail') &&
      <PlayerPanel mail={activeOverlay === 'mail'} state={state} defensePower={computeDefensePower(state)}
        onUpdate={updates.open} onClose={close} onSalary={collectSalary} onChest={handleClaimDailyChest}
        onMute={() => handleUpdateState(prev => ({ ...prev, muted: !prev.muted }))}
        onDefense={() => setActiveOverlay('defense')} />}
    {updates.visible && <UpdateDialog {...updates} />}
    {globalToast && <div className="war-toast mw-stroke-text" role="status">{globalToast}</div>}
  </>;
};

export const App: React.FC = () => (
  <GameProvider>
    <AppContent />
  </GameProvider>
);

export default App;
