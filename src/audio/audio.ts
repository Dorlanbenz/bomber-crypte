import { Music, type Scene, type TrackId } from './music.ts';
import { TOUCH } from '../ui/touch.ts';

/** Les bruitages sont fabriqués en direct. La musique vient de `music.ts` ; la partition d'ici sert de secours si une piste manque. */
export interface Tune { root: number; scale: number[]; tempo: number; }

const FALL: Tune = { root: 98, scale: [0, 2, 3, 5, 7, 8, 10], tempo: 64 };

export class Sound {
  ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private mus!: GainNode; private rev!: ConvolverNode; private noise!: AudioBuffer;
  vol = 0.8; volMusic = 0.55; music: Music | null = null; private scene: Scene | null = null; private forced: TrackId | null = null;
  private tune: Tune = FALL; private step = 0; private nextT = 0; private timer = 0; private heat = 0; private boss = false; private chord = 0; private motif: number[] = [];
  private last = new Map<string, number>(); private muted = false;

  /** À appeler sur un geste de l'utilisateur : les navigateurs l'exigent. */
  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    let c: AudioContext; try { c = new AudioContext(); } catch { return; }
    this.ctx = c;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(comp); this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    // Réverbération de cave : bruit qui s'éteint
    const L = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const k = i / L; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * k); a[i] = lp * Math.pow(1 - k, 3.2); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.9; this.rev.connect(rg); rg.connect(this.master);
    const tr = c.createGain(); tr.gain.value = 1.35; tr.connect(this.mus); this.music = new Music(c, tr, TOUCH); this.music.setScene(this.scene); this.music.force(this.forced);
    this.apply(); this.nextT = c.currentTime + 0.2; this.timer = window.setInterval(() => this.sched(), 60);
  }
  apply(): void { if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.vol, t, 0.05); this.mus.gain.setTargetAtTime(this.volMusic * 0.6, t, 0.2); this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, t, 0.05); }
  mute(m: boolean): void { this.muted = m; this.apply(); }
  setTune(t: Tune): void { this.tune = t; this.step = 0; this.motif = Array.from({ length: 8 }, () => Math.floor(Math.random() * 7)); }
  /** Pistes du lieu ; mémorisé si le son n'a pas encore démarré. */
  setScene(s: Scene): void { this.scene = s; this.music?.setScene(s); }
  force(id: TrackId | null): void { this.forced = id; this.music?.force(id); }
  /** 0 = calme, 1 = combat. */
  setHeat(h: number, boss: boolean): void { this.heat += (h - this.heat) * 0.05; this.boss = boss; }

  private osc(type: OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number, out: AudioNode, wet = 0, att = 0.004): void {
    const c = this.ctx!; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); } o.start(t); o.stop(t + dur + 0.05);
  }
  private hiss(type: BiquadFilterType, f0: number, f1: number, q: number, t: number, dur: number, vol: number, out: AudioNode, wet = 0, att = 0.003): void {
    const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); }
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  /** Joue un effet ; `k` module le volume (distance). */
  play(name: string, k = 1, pitch = 1): void {
    const c = this.ctx; if (!c || k < 0.03 || c.state !== 'running') return; const now = c.currentTime; if (now - (this.last.get(name) ?? -1) < 0.035) return; this.last.set(name, now);
    const p = pitch * (0.94 + Math.random() * 0.12), t = now, s = this.sfx;
    const O = (ty: OscillatorType, a: number, b: number, d: number, v: number, dt = 0, wet = 0, att = 0.004) => this.osc(ty, a * p, b * p, t + dt, d, v * k, s, wet, att);
    const N = (ty: BiquadFilterType, a: number, b: number, q: number, d: number, v: number, dt = 0, wet = 0, att = 0.003) => this.hiss(ty, a * p, b * p, q, t + dt, d, v * k, s, wet, att);
    switch (name) {
      case 'swing': N('bandpass', 700, 2400, 1.2, 0.17, 0.32, 0, 0.05, 0.05); break;
      case 'heavy': N('bandpass', 300, 1300, 1.1, 0.3, 0.5, 0, 0.1, 0.09); break;
      case 'hit': N('lowpass', 2600, 300, 1, 0.12, 0.7); O('triangle', 190, 60, 0.14, 0.6); O('square', 900, 260, 0.05, 0.07); break;
      case 'crit': N('lowpass', 5200, 300, 1, 0.2, 0.8, 0, 0.2); O('triangle', 240, 45, 0.24, 0.8); O('sawtooth', 1500, 320, 0.12, 0.12, 0, 0.25); break;
      case 'bone': N('highpass', 1600, 3200, 2, 0.05, 0.4); O('square', 620, 300, 0.05, 0.12); O('square', 430, 210, 0.06, 0.1, 0.04); break;
      case 'block': O('square', 1300, 900, 0.09, 0.11, 0, 0.2); O('triangle', 520, 260, 0.13, 0.45); N('highpass', 3000, 2400, 1, 0.06, 0.32); break;
      case 'parry': for (const f of [2093, 3136, 4186, 5274]) O('sine', f, f * 0.995, 0.9, 0.14, 0, 0.5); N('highpass', 5000, 3000, 1, 0.09, 0.5, 0, 0.3); O('triangle', 330, 90, 0.2, 0.5); break;
      case 'dodge': N('bandpass', 500, 1500, 0.8, 0.26, 0.34, 0, 0.05, 0.08); break;
      case 'perfect': O('sine', 880, 1760, 0.35, 0.2, 0, 0.6); O('sine', 1320, 2640, 0.45, 0.13, 0.05, 0.6); N('bandpass', 3500, 500, 1, 0.5, 0.25, 0, 0.5); break;
      case 'hurt': O('sawtooth', 190, 80, 0.24, 0.3); N('lowpass', 1300, 200, 1, 0.2, 0.75); break;
      case 'die': O('sawtooth', 220, 40, 1.3, 0.34, 0, 0.5); N('lowpass', 900, 80, 1, 1, 0.6, 0, 0.4); break;
      case 'bolt': N('highpass', 1700, 700, 1, 0.09, 0.4); O('triangle', 620, 130, 0.1, 0.42); break;
      case 'cast': O('sine', 420, 980, 0.24, 0.24, 0, 0.35, 0.03); O('triangle', 630, 1470, 0.2, 0.1, 0.02, 0.35); N('bandpass', 1200, 4200, 2, 0.24, 0.14, 0, 0.3, 0.05); break;
      case 'arcane': O('sine', 900, 420, 0.16, 0.2, 0, 0.2); O('square', 1700, 700, 0.07, 0.04); break;
      case 'fire': N('lowpass', 500, 2800, 0.7, 0.42, 0.5, 0, 0.25, 0.08); O('sawtooth', 90, 190, 0.32, 0.14); break;
      case 'ice': for (let i = 0; i < 5; i++) O('sine', 1800 + i * 540, 1500 + i * 500, 0.4, 0.09, i * 0.03, 0.5); N('highpass', 3600, 7000, 1, 0.5, 0.26, 0, 0.4); break;
      case 'zap': for (let i = 0; i < 4; i++) { N('bandpass', 3200, 900, 3, 0.06, 0.55, i * 0.045, 0.2); O('sawtooth', 1500 - i * 200, 180, 0.07, 0.15, i * 0.045); } break;
      case 'gong': for (const [i, f] of [98, 147, 233, 311, 392].entries()) O('sine', f, f * 0.985, 2.6 - i * 0.3, 0.3 / (1 + i * 0.5), 0, 0.5); N('bandpass', 900, 200, 0.8, 0.5, 0.5); break;
      case 'boom': N('lowpass', 1800, 60, 0.7, 0.9, 1.3, 0, 0.5); O('sine', 125, 28, 0.7, 1.2, 0, 0.1); O('triangle', 260, 40, 0.18, 0.6); break;
      case 'slam': N('lowpass', 700, 50, 0.8, 0.5, 1, 0, 0.35); O('sine', 95, 30, 0.45, 1.1); break;
      case 'fuse': N('highpass', 4200, 6000, 1, 0.7, 0.11); break;
      case 'place': O('triangle', 210, 120, 0.09, 0.4); N('lowpass', 900, 300, 1, 0.07, 0.3); break;
      case 'coin': O('square', 1568, 1568, 0.05, 0.05); O('square', 2093, 2093, 0.16, 0.055, 0.05, 0.2); break;
      case 'chest': O('sawtooth', 130, 210, 0.42, 0.13, 0, 0.3, 0.1); N('bandpass', 700, 1300, 5, 0.42, 0.18, 0, 0.3, 0.1); for (const [i, f] of [523, 659, 784, 1047].entries()) O('triangle', f, f, 0.55, 0.15, 0.32 + i * 0.08, 0.5); break;
      case 'loot': for (const [i, f] of [784, 988, 1319].entries()) O('triangle', f, f, 0.4, 0.14, i * 0.06, 0.45); break;
      case 'potion': for (let i = 0; i < 5; i++) O('sine', 300 + i * 90, 520 + i * 110, 0.09, 0.2, i * 0.07); O('sine', 660, 990, 0.5, 0.12, 0.36, 0.5); break;
      case 'level': for (const [i, f] of [392, 523, 659, 784, 1047, 1319].entries()) O('triangle', f, f, 0.8, 0.17, i * 0.075, 0.6); break;
      case 'shrine': for (const [i, f] of [262, 392, 523, 784].entries()) O('sine', f, f * 1.003, 2, 0.15, i * 0.16, 0.8, 0.2); break;
      case 'portal': O('sawtooth', 60, 240, 1.8, 0.16, 0, 0.8, 0.6); O('sine', 220, 880, 1.8, 0.2, 0, 0.8, 0.5); N('bandpass', 300, 3000, 1.5, 1.8, 0.28, 0, 0.7, 0.7); break;
      case 'key': for (const [i, f] of [1047, 1319, 1568, 2093].entries()) O('sine', f, f, 0.9, 0.15, i * 0.1, 0.6); break;
      case 'summon': O('sawtooth', 70, 140, 0.9, 0.22, 0, 0.6, 0.3); N('bandpass', 260, 800, 2, 0.9, 0.38, 0, 0.6, 0.3); break;
      case 'roar': O('sawtooth', 120, 52, 1.1, 0.4, 0, 0.6, 0.08); O('square', 84, 40, 1.1, 0.22, 0, 0.5, 0.08); N('lowpass', 1100, 260, 2, 1, 0.55, 0, 0.6, 0.1); break;
      case 'alert': O('square', 330, 440, 0.09, 0.07, 0, 0.2); O('square', 440, 587, 0.12, 0.07, 0.09, 0.2); break;
      case 'warn': O('triangle', 880, 860, 0.1, 0.1); break;
      case 'break': N('lowpass', 3000, 400, 1, 0.24, 0.7, 0, 0.15); for (let i = 0; i < 3; i++) O('square', 300 - i * 60, 120, 0.05, 0.14, i * 0.05); break;
      case 'spikes': N('highpass', 2400, 5200, 2, 0.13, 0.35); O('sawtooth', 700, 1500, 0.08, 0.09); break;
      case 'ghost': O('sine', 520, 300, 0.7, 0.16, 0, 0.8, 0.15); O('sine', 660, 340, 0.8, 0.11, 0.05, 0.8, 0.15); break;
      case 'splat': N('lowpass', 900, 160, 2, 0.16, 0.7); O('sine', 260, 70, 0.16, 0.4); O('sine', 420, 150, 0.09, 0.16, 0.05); break;
      case 'step': N('lowpass', 480, 180, 1, 0.055, 0.14); break;
      case 'ui': O('triangle', 660, 700, 0.06, 0.14); break;
      case 'voice': O('triangle', 210, 185, 0.055, 0.16); O('square', 420, 380, 0.035, 0.025); break;
      case 'click': O('triangle', 440, 660, 0.09, 0.2); N('highpass', 2600, 3000, 1, 0.025, 0.12); break;
      case 'no': O('square', 180, 140, 0.13, 0.1); break;
      case 'buy': O('square', 1319, 1319, 0.06, 0.06); O('square', 1760, 1760, 0.2, 0.06, 0.07, 0.3); N('highpass', 4200, 5000, 2, 0.1, 0.18); break;
      case 'win': for (const [i, f] of [392, 494, 587, 784, 988, 1175].entries()) O('triangle', f, f, 1.9, 0.17, i * 0.12, 0.8, 0.02); break;
    }
  }

  private note(deg: number, oct: number): number { const s = this.tune.scale; const o = Math.floor(deg / s.length); return this.tune.root * Math.pow(2, (s[((deg % s.length) + s.length) % s.length] + 12 * (o + oct)) / 12); }

  /** Partition infinie : nappe, basse, thème, et percussions qui montent avec le danger. */
  private sched(): void {
    const c = this.ctx!; if (c.state !== 'running') return; this.music?.tick(0.06, this.heat, this.boss); if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05; if (this.music?.live) return;
    while (this.nextT < c.currentTime + 0.18) {
      const tempo = this.tune.tempo * (1 + this.heat * 0.45 + (this.boss ? 0.16 : 0)), dt = 60 / tempo / 4, t = this.nextT, s = this.step, M = this.mus, H = this.heat;
      const bar = Math.floor(s / 16);
      if (s % 32 === 0) { this.chord = [0, 5, 3, 4, 0, 2, 5, 4][(bar / 2) % 8 | 0]; for (const [i, d] of [0, 2, 4].entries()) { const f = this.note(this.chord + d, i === 0 ? 0 : 1); this.osc('sawtooth', f, f * 1.002, t, dt * 34, 0.018, this.lp(500 + H * 500), 0, dt * 9); this.osc('sine', f * 1.004, f, t, dt * 34, 0.05, M, 0.35, dt * 8); } }
      if (s % 16 === 0 || (H > 0.45 && s % 4 === 2)) this.osc('triangle', this.note(this.chord, -1), this.note(this.chord, -1), t, dt * (H > 0.45 ? 3 : 13), 0.17, M, 0.05, 0.02);
      // Thème : quelques notes de luth, plus denses quand ça chauffe
      if (this.motif.length && s % 2 === 0) { const m = this.motif[(s / 2) % 8 | 0], play = (s / 2 + bar) % 8 | 0; if ([0, 3, 6].includes(play) ? Math.random() < 0.62 : Math.random() < 0.08 + H * 0.4) { const f = this.note(this.chord + m, 2); this.osc('triangle', f, f, t, 0.9, 0.055, M, 0.5); this.osc('sine', f * 2, f * 2, t, 0.35, 0.016, M, 0.4); } }
      if (s % 128 === 120 && Math.random() < 0.7) this.motif = this.motif.map(v => (Math.random() < 0.35 ? Math.floor(Math.random() * 8) : v));
      if (H > 0.2) {
        const v = Math.min(1, H * 1.15);
        if (s % 8 === 0 || (this.boss && s % 16 === 6) || (H > 0.7 && s % 16 === 11)) { this.osc('sine', 105, 38, t, 0.32, 0.5 * v, M, 0.12); this.hiss('lowpass', 420, 90, 1, t, 0.14, 0.24 * v, M, 0.15); }
        if (s % 16 === 4 || s % 16 === 12) { this.hiss('bandpass', 1500, 700, 0.8, t, 0.16, 0.16 * v, M, 0.3); this.osc('triangle', 210, 130, t, 0.12, 0.14 * v, M, 0.2); }
        if (s % 2 === 0) this.hiss('highpass', 7200, 8600, 1, t, 0.035, 0.035 * v, M);
        if (this.boss && s % 32 === 0) for (const d of [0, 4]) { const f = this.note(this.chord + d, 1); this.osc('sawtooth', f, f * 0.995, t, dt * 9, 0.055, this.lp(1500), 0, 0.05); }
      }
      this.step++; this.nextT += dt;
    }
  }
  private lpc: BiquadFilterNode | null = null;
  private lp(f: number): AudioNode { const c = this.ctx!; if (!this.lpc) { this.lpc = c.createBiquadFilter(); this.lpc.type = 'lowpass'; this.lpc.connect(this.mus); const w = c.createGain(); w.gain.value = 0.5; this.lpc.connect(w); w.connect(this.rev); } this.lpc.frequency.setTargetAtTime(f, c.currentTime, 0.3); return this.lpc; }
  stop(): void { clearInterval(this.timer); }
}
