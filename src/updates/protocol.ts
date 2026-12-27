import { APP_VERSION, SAVE_KEYS, UPDATE_URL } from '../config/appConfig';
import { desktop } from '../desktop';
import { verifySaveSignature } from '../core/SaveManager';

export const addressKey = 'juntuan.update.url';
const backupKey = 'juntuan.update.save';
const trialKey = 'juntuan.update.trial';
export interface Offer {
  type: 'available';
  version: string;
  notes: string;
  size: number;
  full: boolean;
  required: boolean;
}
export type Notice = Offer | {type:'progress'; percent:number} | {type:'error'; message:string}
  | {type:'confirmed'|'current'|'staged'|'installer'};

export function endpoint(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
        url.pathname.endsWith('.json') || url.href.length > 1024) return '';
    return url.href.replace(/\/+$/, '') + '/';
  } catch { return ''; }
}

export function currentAddress() {
  try { return UPDATE_URL || localStorage.getItem(addressKey) || ''; }
  catch { return UPDATE_URL; }
}

export function backupSave() {
  const raw = localStorage.getItem(SAVE_KEYS.CURRENT);
  if (!raw || !verifySaveSignature(JSON.parse(raw))) throw Error('invalid save');
  localStorage.setItem(backupKey, raw);
  if (localStorage.getItem(backupKey) !== raw) throw Error('backup failed');
}

export function markTrial(target: string) {
  localStorage.setItem(trialKey, JSON.stringify({ from: APP_VERSION, target }));
}

export function confirmTrial() {
  try { localStorage.removeItem(trialKey); } catch { /* storage unavailable */ }
}

// Must run before GameProvider loads or migrates the save. Never restore a stale
// backup after the new client has reported a successful first render.
export function restoreTrial() {
  try {
    const trial = JSON.parse(localStorage.getItem(trialKey) || 'null');
    if (trial?.from !== APP_VERSION) return '';
    const raw = localStorage.getItem(backupKey);
    if (raw && verifySaveSignature(JSON.parse(raw))) localStorage.setItem(SAVE_KEYS.CURRENT, raw);
    confirmTrial();
    return String(trial.target);
  } catch { return ''; }
}

type AndroidWindow = Window & { JuntuanUpdates?: { postMessage(msg:string):void } };
const android = typeof window !== 'undefined' && window.location.hostname === 'juntuan.invalid'
  ? (window as AndroidWindow).JuntuanUpdates : undefined;
export const installed = Boolean(desktop || android);

export function send(command: string) {
  if (desktop) desktop.postMessage(`update:${command}`);
  else android?.postMessage(command);
}
export function listen(receive:(notice:Notice)=>void) {
  function fromDesktop(e:MessageEvent) {
    if (typeof e.data?.type === 'string') receive(e.data);
  }
  function fromAndroid(e:Event) { receive((e as CustomEvent<Notice>).detail); }
  desktop?.addEventListener('message',fromDesktop);
  window.addEventListener('gameupdate',fromAndroid);
  return () => {
    desktop?.removeEventListener('message',fromDesktop);
    window.removeEventListener('gameupdate',fromAndroid);
  };
}
