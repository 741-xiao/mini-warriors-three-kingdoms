import { useEffect, useRef } from 'react';
import { CloudDownload, ScrollText } from 'lucide-react';
import { APP_VERSION, UPDATE_URL } from '../config/appConfig';
import type { useUpdates } from './useUpdates';
import './updates.css';

export function UpdateDialog(props:ReturnType<typeof useUpdates>) {
  const { offer, phase, percent, locked, dismiss, error } = props;
  const dialog = useRef<HTMLDivElement>(null);
  const title = offer && phase === 'available' ? '发现新版本' : '游戏更新';
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    return () => { if (previous instanceof HTMLElement) previous.focus(); };
  },[]);
  useEffect(() => {
    function back(e:Event) {
      e.preventDefault();
      e.stopImmediatePropagation();
      dismiss();
    }
    document.addEventListener('panelback',back,true);
    return () => document.removeEventListener('panelback',back,true);
  },[dismiss]);
  const canEdit = !UPDATE_URL && !locked && (phase === 'error' || phase === 'current' || phase === 'available');
  return <div className="patch-veil">
    <div ref={dialog} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby="patch-title"
      className="mw-wood-modal patch-dialog" onKeyDown={e => {
        if (e.key === 'Escape') dismiss();
        if (e.key !== 'Tab') return;
        const buttons = Array.from(dialog.current!.querySelectorAll<HTMLElement>('button,input'));
        const i = buttons.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }}>
      <header><ScrollText size={24}/><h2 id="patch-title">{title}</h2><small>当前 v{APP_VERSION}</small></header>
      <section className="mw-parchment-card mw-scroll" aria-live="polite">
        {phase === 'setup' && <>
          <label htmlFor="feed-address">更新地址</label>
          <p>请输入游戏发布者提供的地址。验证通过后，今后启动游戏会自动检查更新。</p>
          <input id="feed-address" type="url" autoCapitalize="none" spellCheck={false} maxLength={1024}
            placeholder="https://example.com/game/" value={props.address}
            onChange={e => props.setAddress(e.target.value)} onKeyDown={e => {if (e.key === 'Enter') props.check();}}/>
        </>}
        {phase === 'checking' && <p>正在检查新版本…</p>}
        {phase === 'web' && <p>网页版请刷新页面。安卓和电脑客户端可在这里下载更新。</p>}
        {phase === 'current' && <p>已是最新版本。</p>}
        {offer && <>
          <strong>v{offer.version}　{offer.full ? '客户端升级' : '资源更新'} · {offer.size < 1048576
            ? Math.ceil(offer.size/1024) + ' KB' : (offer.size/1048576).toFixed(1) + ' MB'}</strong>
          {phase === 'available' && <><p className="patch-notes">{offer.notes}</p>
            <small>{offer.required ? '此版本需要更新。' : ''}将自动备份进度，{offer.full ? '请按系统提示完成升级。' : '完成后重新进入游戏。'}</small></>}
        </>}
        {phase === 'downloading' && <><p>正在下载并校验… {percent}%</p><progress max="100" value={percent}/></>}
        {phase === 'applying' && <p>已备份进度，正在应用更新…</p>}
        {phase === 'installer' && <p>请按系统提示安装。如果刚允许了安装权限，请再点一次「继续安装」。</p>}
        {error && <p role="alert">{error}</p>}
      </section>
      <footer>
        {canEdit && <button className="patch-link" onClick={props.configure}>更改地址</button>}
        {!locked && <button className="mw-btn-blue" onClick={dismiss}>{phase === 'available' ? '稍后更新' : '返回'}</button>}
        {phase === 'setup' && <button className="mw-btn-gold" onClick={props.check}>验证并保存</button>}
        {phase === 'available' && <button className="mw-btn-gold" onClick={props.download}><CloudDownload size={18}/>立即更新</button>}
        {phase === 'error' && <button className="mw-btn-gold" onClick={props.retry}>重试</button>}
        {phase === 'installer' && <button className="mw-btn-gold" onClick={props.install}>继续安装</button>}
      </footer>
    </div>
  </div>;
}
