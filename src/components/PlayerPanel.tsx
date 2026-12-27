import { APP_AUTHOR, APP_VERSION, AUTHOR_URL } from '../config/appConfig';
import type { PlayerState } from '../types/game';
import { getLordOfficialRank } from '../data/triviaAndGifts';
import { getLordExpToNextLevel } from '../state/gameState';

interface PanelProps {
  state: PlayerState;
  defensePower: number;
  mail: boolean;
  onClose: () => void;
  onSalary: () => void;
  onChest: () => void;
  onUpdate: () => void;
  onMute: () => void;
  onDefense: () => void;
}

export function PlayerPanel({state:s, defensePower, mail, onClose, onSalary, onChest, onUpdate, onMute, onDefense}: PanelProps) {
  const rank = getLordOfficialRank(s.lordLevel, s.conqueredCityIds.length);
  return <div className="war-screen">
    <header className="war-header"><h2>{mail ? '战报' : s.lordName}</h2>
      {!mail && <span>{rank.title} · 等级 {s.lordLevel} · 经验 {s.lordExp}/{getLordExpToNextLevel(s.lordLevel)}</span>}
      <button className="mw-btn-red" onClick={onClose}>返回</button>
    </header>
    <section className="paper ledger mw-scroll">
      {mail ? s.battleLogs.length === 0 ? <center>暂无战报，出征后可查看战果。</center> :
        s.battleLogs.map(log=><article key={log.id}><b>{log.victory ? '胜' : '败'}　{log.title}</b>　{log.timeText}<p>{log.summary}</p></article>)
        : <>
          <div className="pay-row version-line">
            <span>游戏版本　<b>v{APP_VERSION}</b></span>
            <button className="mw-btn-blue" onClick={onUpdate}>检查更新</button>
          </div>
          <div className="app-credit">
            <span>作者　<a href={AUTHOR_URL} target="_blank" rel="noreferrer">{APP_AUTHOR}</a></span>
            <span>更新源　GitHub</span>
          </div>
          <div className="stock-list">
            {Object.entries({铜钱:s.gold,木材:s.wood,石料:s.stone,生铁:s.iron,元宝:s.ingots,粮草:s.food,锻造石:s.forgingStones,招贤券:s.recruitTickets,魂石:s.soulStones,经验丹:s.expPills,城池:s.conqueredCityIds.length,城防:defensePower}).map(([name,n])=>
              <span key={name}>{name} <b>{n}</b></span>)}
          </div>
          <p>军令 {s.stamina}/{s.maxStamina}　每 5 分钟恢复 1 枚</p>
          <div className="pay-row"><span>每日俸禄 · 铜钱 {rank.salaryGold}　元宝 {rank.salaryIngots}　军令 20</span>
            <button className="mw-btn-gold" disabled={s.salaryClaimed} onClick={onSalary}>{s.salaryClaimed?'已领取':'领俸禄'}</button></div>
          <div className="pay-row">今日胜场 {s.dailyBattleWins}/10 · 元宝 120　魂石 40　虎符 1
            <button className="mw-btn-gold" disabled={s.dailyChestClaimed} onClick={onChest}>{s.dailyChestClaimed?'已领取':'战功箱'}</button></div>
          <div className="pay-row"><button className="mw-btn-blue" onClick={onMute}>音效 {s.muted?'关':'开'}</button>
            <button className="mw-btn-gold" onClick={onDefense}>城防布阵</button></div>
        </>}
    </section>
  </div>;
}
