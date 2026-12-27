import { useEffect, useRef, useState } from 'react';
import { APP_VERSION, UPDATE_URL } from '../config/appConfig';
import { addressKey, backupSave, confirmTrial, currentAddress, endpoint, installed, listen, markTrial, send } from './protocol';
import type { Notice, Offer } from './protocol';

type Phase = 'idle'|'setup'|'checking'|'current'|'available'|'downloading'|'applying'|'installer'|'error'|'web';
export function useUpdates(onMap:boolean) {
  const [phase,setPhase] = useState<Phase>('idle');
  const [manual,setManual] = useState(false);
  const [offer,setOffer] = useState<Offer>();
  const [percent,setPercent] = useState(0);
  const [error,setError] = useState('');
  const [address,setAddress] = useState(currentAddress);
  const pendingAddress = useRef('');
  const proposal = useRef<Offer | undefined>(undefined);
  const started = useRef(false);
  const visible = manual || (onMap && phase === 'available');
  const locked = phase === 'downloading' || phase === 'applying' || !!offer?.required;
  function fail(message:string) { setError(message); setPhase('error'); }
  function check(raw:string) {
    if (!installed) return setPhase('web');
    const url = endpoint(raw);
    if (!url) {
      setPhase('setup');
      setError(raw ? '请填写完整的 HTTPS 目录地址。' : '');
      return;
    }
    proposal.current = undefined;
    setOffer(undefined);
    pendingAddress.current = url;
    setError('');
    setPhase('checking');
    send('check ' + url);
  }

  useEffect(() => {
    function receive(msg:Notice) {
      if (msg.type === 'confirmed') { confirmTrial(); return; }
      if (msg.type === 'available' || msg.type === 'current') {
        if (!UPDATE_URL && pendingAddress.current) {
          try { localStorage.setItem(addressKey,pendingAddress.current); } catch { /* session only */ }
        }
        proposal.current = msg.type === 'available' ? msg : undefined;
        setOffer(proposal.current);
        setPhase(msg.type);
      } else if (msg.type === 'error') {
        confirmTrial();
        fail(msg.message);
      } else if (msg.type === 'progress') {
        setPercent(msg.percent);
      } else if (msg.type === 'staged' && proposal.current) {
        try {
          backupSave();
          if (!proposal.current.full) markTrial(proposal.current.version);
        } catch { fail('存档备份失败。请检查可用空间后重试。'); return; }
        setPhase('applying');
        send('apply');
      } else if (msg.type === 'installer') setPhase('installer');
    }
    const stop = listen(receive);
    if (!started.current) {
      started.current = true;
      send('ready ' + APP_VERSION);
      const url = currentAddress();
      if (window.juntuanRolledBack) {
        setManual(true);
        fail('新版启动失败，已恢复上个版本和更新前的存档。');
      } else if (url && installed) check(url);
    }
    return stop;
  }, []);

  function open() {
    setManual(true);
    if (phase !== 'checking' && phase !== 'available') check(currentAddress());
  }
  function dismiss() {
    if (locked) return;
    setManual(false);
    if (phase !== 'checking') setPhase('idle');
    setAddress(currentAddress());
    setOffer(undefined);
    setError('');
  }
  function download() {
    setManual(true);
    setError('');
    setPercent(0);
    setPhase('downloading');
    send('download');
  }
  function configure() {
    setAddress(currentAddress());
    setPhase('setup');
    setError('');
    setOffer(undefined);
  }
  return { phase, visible, locked, offer, percent, error, address, setAddress, configure,
    open, dismiss, download, check: () => check(address), retry: () => offer ? download() : check(address),
    install: () => send('apply') };
}

declare global { interface Window { juntuanRolledBack?: string } }
