/**
 * Web Audio API 国风战鼓 / 刀剑 / 弓箭 / 计略 / 点击音效合成器
 * 零外部音频死链，即时响应
 *
 * v1.1.0 升级：
 * - 分轨 GainNode 总线（master / sfx / ui / bgm）+ setBusVolume()
 * - 复音数上限保护（MAX_ACTIVE_VOICES = 14），防止千人混战生成无界振荡器
 * - 可选立体声声像定位（pan?: number）
 * - 100% 兼容既有 play*() 方法签名与 muted 属性读写
 */

export type AudioBus = 'master' | 'sfx' | 'ui' | 'bgm';

export const MAX_ACTIVE_VOICES = 14;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;

  private _muted = false;
  private busVolumes: Record<AudioBus, number> = {
    master: 1.0,
    sfx: 1.0,
    ui: 1.0,
    bgm: 0.7,
  };

  private activeVoices = 0;
  private lastSfxTime: Record<string, number> = {};

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(value: boolean) {
    this._muted = Boolean(value);
    this.syncBusGains();
  }

  public setBusVolume(bus: AudioBus, value: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
    this.busVolumes[bus] = clamped;
    this.syncBusGains();
  }

  public getBusVolume(bus: AudioBus): number {
    return this.busVolumes[bus];
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices;
  }

  private syncBusGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.uiGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this._muted ? 0 : this.busVolumes.master, now);
    this.sfxGain.gain.setValueAtTime(this.busVolumes.sfx, now);
    this.uiGain.gain.setValueAtTime(this.busVolumes.ui, now);
    this.bgmGain.gain.setValueAtTime(this.busVolumes.bgm, now);
  }

  private ensureCtx(): AudioContext | null {
    if (this._muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        this.ctx = ctx;
        this.masterGain = ctx.createGain();
        this.sfxGain = ctx.createGain();
        this.uiGain = ctx.createGain();
        this.bgmGain = ctx.createGain();

        this.sfxGain.connect(this.masterGain);
        this.uiGain.connect(this.masterGain);
        this.bgmGain.connect(this.masterGain);
        this.masterGain.connect(ctx.destination);
        this.syncBusGains();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getBusNode(bus: Exclude<AudioBus, 'master'>): GainNode | null {
    if (bus === 'ui') return this.uiGain;
    if (bus === 'bgm') return this.bgmGain;
    return this.sfxGain;
  }

  private connectToBus(
    ctx: AudioContext,
    sourceGain: GainNode,
    bus: Exclude<AudioBus, 'master'>,
    pan?: number
  ): void {
    const dest = this.getBusNode(bus) ?? ctx.destination;
    if (pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
      sourceGain.connect(panner);
      panner.connect(dest);
    } else {
      sourceGain.connect(dest);
    }
  }

  private allocateVoice(highPriority = false): boolean {
    if (!highPriority && this.activeVoices >= MAX_ACTIVE_VOICES) {
      return false;
    }
    if (highPriority && this.activeVoices >= MAX_ACTIVE_VOICES + 4) {
      return false;
    }
    this.activeVoices++;
    return true;
  }

  private trackOscillator(osc: OscillatorNode): void {
    let released = false;
    osc.onended = () => {
      if (!released) {
        released = true;
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }
    };
  }

  private throttle(key: string, minMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastSfxTime[key] || 0) < minMs) return false;
    this.lastSfxTime[key] = now;
    return true;
  }

  playClick() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.throttle('click', 40) || !this.allocateVoice(true)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.055);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    this.connectToBus(ctx, gain, 'ui');
    this.trackOscillator(osc);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
  }

  playWarDrum() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.throttle('drum', 200)) return;
    const now = ctx.currentTime;
    [0, 0.18, 0.36].forEach((offset, i) => {
      if (!this.allocateVoice(true)) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 2 ? 125 : 95, now + offset);
      osc.frequency.exponentialRampToValueAtTime(36, now + offset + 0.25);
      gain.gain.setValueAtTime(i === 2 ? 0.35 : 0.24, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
      osc.connect(gain);
      this.connectToBus(ctx, gain, 'sfx');
      this.trackOscillator(osc);
      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    });
  }

  playClash(pan?: number) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.throttle('clash', 110) || !this.allocateVoice(false)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(900 + Math.random() * 450, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    this.connectToBus(ctx, gain, 'sfx', pan);
    this.trackOscillator(osc);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  }

  playArrow(pan?: number) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.throttle('arrow', 95) || !this.allocateVoice(false)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.025, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);
    osc.connect(gain);
    this.connectToBus(ctx, gain, 'sfx', pan);
    this.trackOscillator(osc);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  }

  playSkill(pan?: number) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.throttle('skill', 160) || !this.allocateVoice(true)) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.34);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    this.connectToBus(ctx, gain, 'sfx', pan);
    this.trackOscillator(osc);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playStratagem(pan?: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Pentatonic chime + deep boom
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.allocateVoice(true)) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.12, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.45);
      osc.connect(gain);
      this.connectToBus(ctx, gain, 'sfx', pan);
      this.trackOscillator(osc);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.48);
    });
  }

  playVictory(win: boolean) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = win ? [392, 493.88, 587.33, 783.99] : [330, 293.66, 261.63, 220];
    notes.forEach((f, idx) => {
      if (!this.allocateVoice(true)) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      gain.gain.setValueAtTime(0.18, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.5);
      osc.connect(gain);
      this.connectToBus(ctx, gain, 'sfx');
      this.trackOscillator(osc);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.55);
    });
  }
}

export const soundEngine = new SoundEngine();
