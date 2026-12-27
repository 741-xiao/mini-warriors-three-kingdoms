import React, { useState } from 'react';
import { PlayerState } from '../types/game';
import {
  CAMPAIGN_CHAPTERS,
  CampaignChapterDef,
  CampaignDifficulty,
  CampaignStageDef,
} from '../data/campaigns';
import { CAMPAIGN_DIFFICULTY_MULTIPLIERS } from '../config/appConfig';
import { appEventBus } from '../state/GameStore';
import {
  claimCampaignStarChest,
  sweepCampaignStage,
  SweepCampaignSummary,
} from '../systems/campaignActions';
import { HeroAvatar } from './HeroAvatar';
import { soundEngine } from '../audio/soundEngine';

interface CampaignModalProps {
  resumeKey?: string;
  playerState: PlayerState;
  onUpdateState: (u: (prev: PlayerState) => PlayerState) => void;
  onLaunchStage: (chapter: CampaignChapterDef, diff: CampaignDifficulty, stage: CampaignStageDef) => void;
  onShowToast: (msg: string) => void;
  onClose: () => void;
}

const CAMPAIGN_POSTER_ART: Record<string, string> = {
  huangjin: '/assets/ui/campaign_huangjin.jpg',
  dongzhuo: '/assets/ui/campaign_dongzhuo.jpg',
  guandu: '/assets/ui/campaign_guandu.jpg',
  chibi: '/assets/ui/campaign_chibi.jpg',
};

export const CampaignModal: React.FC<CampaignModalProps> = ({
  resumeKey,
  playerState,
  onUpdateState,
  onLaunchStage,
  onShowToast,
  onClose,
}) => {
  const [chapter, difficulty, index] = resumeKey?.split('_') || [];
  const [selectedDiffs, setSelectedDiffs] = useState<Record<string, CampaignDifficulty>>({
    huangjin: 'normal',
    dongzhuo: 'normal',
    guandu: 'normal',
    chibi: 'normal',
    ...(chapter ? { [chapter]: difficulty as CampaignDifficulty } : {}),
  });
  const [openedChapterId, setOpenedChapterId] = useState<string | null>(chapter || null);
  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(Number(index) || 1);
  const [sweepSummary, setSweepSummary] = useState<SweepCampaignSummary | null>(null);

  React.useEffect(() => {
    function back(event: Event) {
      if (sweepSummary) setSweepSummary(null);
      else if (openedChapterId) setOpenedChapterId(null);
      else return;
      event.preventDefault();
    }
    document.addEventListener('panelback', back, true);
    return () => document.removeEventListener('panelback', back, true);
  }, [sweepSummary, openedChapterId]);

  const getChapterStars = (chapterId: string, diff: CampaignDifficulty) => {
    let sum = 0;
    for (let i = 1; i <= 10; i++) {
      sum += playerState.campaignStars[`${chapterId}_${diff}_${i}`] || 0;
    }
    return sum;
  };

  const isStageUnlocked = (chapterId: string, diff: CampaignDifficulty, idx: number) => {
    if (idx === 1) return true;
    return (playerState.campaignStars[`${chapterId}_${diff}_${idx - 1}`] || 0) > 0;
  };

  if (openedChapterId) {
    const ch = CAMPAIGN_CHAPTERS.find((c) => c.id === openedChapterId)!;
    const diff = selectedDiffs[ch.id] || 'normal';
    const diffLabel = diff === 'normal' ? '普通' : diff === 'elite' ? '精英' : '困难';
    const diffMult = CAMPAIGN_DIFFICULTY_MULTIPLIERS[diff];
    const totalStars = getChapterStars(ch.id, diff);
    const curStage = ch.stages.find((s) => s.idx === selectedStageIdx) || ch.stages[0];
    const stageUnlocked = isStageUnlocked(ch.id, diff, curStage.idx);
    const curStageStars = playerState.campaignStars[`${ch.id}_${diff}_${curStage.idx}`] || 0;

    const handleSweepStage = (times: 1 | 5) => {
      const res = sweepCampaignStage(playerState, { stage: curStage, difficulty: diff, times });
      if (!res.ok) {
        onShowToast(res.message);
        return;
      }
      soundEngine.playStratagem();
      onUpdateState(() => res.state);
      appEventBus.emit('campaign:swept', { stageName: curStage.name, times });
      setSweepSummary(res.summary);
    };

    const handleClaimStarChest = (reqStars: 10 | 20 | 30) => {
      const res = claimCampaignStarChest(playerState, { chapterId: ch.id, difficulty: diff, reqStars });
      if (!res.ok) {
        if (res.message) onShowToast(res.message);
        return;
      }
      soundEngine.playStratagem();
      onUpdateState((prev) => claimCampaignStarChest(prev, { chapterId: ch.id, difficulty: diff, reqStars }).state);
      onShowToast(res.message);
    };

    return <div className="war-screen">
      <header className="war-header">
        <h2>{ch.title}</h2><b>{diffLabel} · {totalStars}★</b>
        <span>军令 {playerState.stamina}</span>
        <div className="chests">{([10,20,30] as const).map(req => {
          const claimed = playerState.claimedCampaignChests.includes(ch.id+'_'+diff+'_'+req);
          return <button key={req} className={totalStars>=req ? 'mw-btn-gold':'seal-tab'}
            disabled={claimed} onClick={()=>handleClaimStarChest(req)}>{claimed?'已领':req+'★'}</button>;
        })}</div>
        <button className="mw-btn-red" onClick={()=>setOpenedChapterId(null)}>返回</button>
      </header>
      <section className="war-route paper">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M10 35 L30 26 L50 34 L70 26 L90 35 L90 70 L70 78 L50 68 L30 78 L10 68" fill="none" stroke="#6b3512" strokeWidth="3" strokeDasharray="6 4" vectorEffect="non-scaling-stroke"/>
        </svg>
        {ch.stages.map((st,i)=>{
          const stars = playerState.campaignStars[ch.id+'_'+diff+'_'+st.idx] || 0;
          const unlocked = isStageUnlocked(ch.id,diff,st.idx);
          const selected = curStage.idx === st.idx;
          return <button key={st.idx} data-unlocked={unlocked} aria-pressed={selected} aria-label={st.name}
            style={{left: (i<5?10+i*20:190-i*20)+'%', top:[35,26,34,26,35,70,78,68,78,68][i]+'%'}}
            onClick={()=>{setSelectedStageIdx(st.idx);soundEngine.playClick()}}>
            <svg viewBox="0 0 52 60"><path d="M5 4H47V55L26 47L5 55Z" stroke="#36180a" strokeWidth="3" fill="currentColor"/>
              <path d="M9 7H43V49L26 43L9 49Z" stroke="#ffdb87" fill="none" strokeWidth="1.5"/>
              <path d="M2 4H50" stroke="#371a0b" strokeWidth="8"/><path d="M2 4H50" stroke="#f7c767" strokeWidth="4"/>
              <text x="26" y="35" textAnchor="middle" fontSize="23" fontWeight="900" fill="#fff5d6">{st.idx}</text>
            </svg>
            <b className="mw-stroke-gold">{stars>0?'★'.repeat(stars):unlocked?'':'未开'}</b>
          </button>;
        })}
      </section>
      <footer className="battle-strip paper">
        <HeroAvatar heroId={curStage.bossHeroId} showName={false} size={46}/>
        <div><b>{curStage.name}</b><p>军令 {curStage.staminaCost}　铜钱 {Math.round(curStage.rewardGold * diffMult)}　魂石 {Math.round(curStage.rewardSoulStones*diffMult)}</p></div>
        {curStageStars===3 && <><button className="mw-btn-blue" onClick={()=>handleSweepStage(1)}>扫荡</button>
          <button className="mw-btn-blue" onClick={()=>handleSweepStage(5)}>五次</button></>}
        <button className="mw-btn-gold" disabled={!stageUnlocked} onClick={()=>onLaunchStage(ch,diff,curStage)}>{stageUnlocked?'进军':'先过前关'}</button>
      </footer>
      {sweepSummary && <div className="war-veil"><section role="dialog" aria-label="扫荡战果" className="paper war-dialog mw-scroll">
        <h2>{curStage.name} · 扫荡 {sweepSummary.times} 次</h2>
        <p>铜钱 {sweepSummary.gold}　木材 {sweepSummary.wood}　石料 {sweepSummary.stone}　生铁 {sweepSummary.iron}</p>
        <p>粮草 {sweepSummary.food}　魂石 {sweepSummary.soulStones}　锻造石 {sweepSummary.forgingStones}</p>
        <p>{sweepSummary.droppedTalismans.map(t=>t.name).join('　')} {sweepSummary.surprises.map(r=>r.label).join('　')}</p>
        <button className="mw-btn-gold" onClick={()=>setSweepSummary(null)}>收下</button>
      </section></div>}
    </div>;
  }

  return <div className="war-screen">
    <header className="war-header">
      <h2>战役</h2><span>军令 {playerState.stamina}/{playerState.maxStamina}</span>
      <button className="mw-btn-red" onClick={onClose}>返回</button>
    </header>
    <div className="chapter-cards">
      {CAMPAIGN_CHAPTERS.map(ch => {
        const diff = selectedDiffs[ch.id];
        const locked = playerState.lordLevel < ch.unlockLordLv;
        const open = () => {
          if (locked) return;
          soundEngine.playClick();
          const next = ch.stages.find(st=>!playerState.campaignStars[ch.id+'_'+diff+'_'+st.idx]);
          setSelectedStageIdx(next?.idx ?? ch.stages.length);
          setOpenedChapterId(ch.id);
        };
        return <article key={ch.id} className="paper" aria-label={ch.title}>
          <button className="poster" disabled={locked} onClick={open} aria-label={ch.title}>
            <img src={CAMPAIGN_POSTER_ART[ch.id]} alt=""/>
            <h2 className="mw-stroke-gold">{ch.title}</h2>
            <strong className="mw-stroke-gold">★ {getChapterStars(ch.id,diff)}/30</strong>
          </button>
          <div>{([['normal','普通'],['elite','精英'],['hard','困难']] as const).map(([id,label])=>
            <button key={id} aria-pressed={diff===id} onClick={()=>setSelectedDiffs(prev=>({...prev,[ch.id]:id}))}>{label}</button>)}</div>
          <button className="mw-btn-gold" disabled={locked} onClick={open}>{locked?ch.unlockLordLv+' 级开启':'参战'}</button>
        </article>;
      })}
    </div>
  </div>;
};
