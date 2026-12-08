import type { MatchEvent } from '../game/types';

type LoopKey = 'crowd' | 'ambience' | 'music';

/** Web Audio mixer: samples for hits and crowd, synthesis for everything gym-specific. */
export class SoundBank {
  private ctx?: AudioContext;
  private master?: GainNode;
  private sfx?: GainNode;
  private musicBus?: GainNode;
  private crowdBus?: GainNode;
  private buffers = new Map<string, AudioBuffer>();
  private loops = new Map<LoopKey, { source: AudioBufferSourceNode; gain: GainNode }>();
  private noise?: AudioBuffer;
  private muted = false;
  private music = true;
  private volume = 0.7;
  private crowdLevel = 0.3;
  private crowdTarget = 0.3;
  private ducked?: boolean;
  private chargeOsc?: { osc: OscillatorNode; gain: GainNode };

  constructor(private readonly data: Record<string, ArrayBuffer>) {}

  unlock(): void {
    if (!this.ctx) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      const ctx = new Context();
      this.ctx = ctx;
      this.master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.ratio.value = 4;
      this.master.connect(compressor).connect(ctx.destination);
      this.sfx = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.crowdBus = ctx.createGain();
      for (const bus of [this.sfx, this.musicBus, this.crowdBus]) bus.connect(this.master);
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const channel = noise.getChannelData(0);
      for (let i = 0; i < channel.length; i += 1) channel[i] = Math.random() * 2 - 1;
      this.noise = noise;
      this.apply();
      for (const [key, bytes] of Object.entries(this.data)) {
        ctx.decodeAudioData(bytes.slice(0)).then((buffer) => this.buffers.set(key, buffer)).catch(() => undefined);
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private apply(): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    this.musicBus?.gain.setTargetAtTime(this.music ? 0.28 : 0, this.ctx.currentTime, 0.3);
  }
  setMuted(muted: boolean): void { this.muted = muted; this.apply(); }
  setVolume(volume: number): void { this.volume = volume; this.apply(); }
  setMusic(on: boolean): void { this.music = on; this.apply(); }

  private play(key: string, volume = 1, rate = 1): void {
    const ctx = this.ctx;
    const buffer = this.buffers.get(key);
    if (!ctx || !buffer || !this.sfx) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.sfx);
    source.start();
  }

  startLoop(key: LoopKey): void {
    const ctx = this.ctx;
    if (!ctx || this.loops.has(key)) return;
    const buffer = this.buffers.get(key);
    if (!buffer) { window.setTimeout(() => this.startLoop(key), 400); return; }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(key === 'music' ? this.musicBus! : key === 'crowd' ? this.crowdBus! : this.sfx!);
    source.start();
    gain.gain.setTargetAtTime(key === 'music' ? (this.ducked ? 0.45 : 1) : key === 'crowd' ? 0.6 : 0.15, ctx.currentTime, 0.8);
    this.loops.set(key, { source, gain });
  }

  setMusicDuck(playing: boolean): void {
    const loop = this.loops.get('music');
    if (!loop || !this.ctx || this.ducked === playing) return;
    this.ducked = playing;
    loop.gain.gain.setTargetAtTime(playing ? 0.45 : 1, this.ctx.currentTime, 0.6);
  }

  private tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(this.sfx);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  private noiseBurst(freq: number, q: number, length: number, volume: number, sweepTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.sfx) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, now);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.02, length * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    source.connect(filter).connect(gain).connect(this.sfx);
    source.start(now, Math.random() * 0.5, length + 0.05);
  }

  /** Referee whistle: two detuned tones with a pea-rattle tremolo. */
  whistle(long = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfx) return;
    const now = ctx.currentTime;
    const length = long ? 0.9 : 0.45;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    out.gain.setValueAtTime(0.12, now + length - 0.08);
    out.gain.exponentialRampToValueAtTime(0.0001, now + length);
    const trem = ctx.createOscillator();
    trem.frequency.value = 38;
    const tremGain = ctx.createGain();
    tremGain.gain.value = 0.05;
    trem.connect(tremGain).connect(out.gain);
    for (const f of [2750, 2890]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(out);
      osc.start(now);
      osc.stop(now + length + 0.05);
    }
    trem.start(now);
    trem.stop(now + length + 0.05);
    out.connect(this.sfx);
  }

  buzzer(): void { this.tone('sawtooth', 220, 210, 0.9, 0.08); this.tone('square', 110, 108, 0.9, 0.05); }

  ui(kind: 'move' | 'select' | 'back'): void {
    if (kind === 'move') this.tone('triangle', 880, 880, 0.08, 0.035);
    else if (kind === 'select') { this.tone('triangle', 660, 660, 0.12, 0.06); this.tone('triangle', 990, 990, 0.14, 0.06, 0.05); }
    else this.tone('triangle', 520, 390, 0.15, 0.05);
  }

  swell(amount: number): void { this.crowdTarget = Math.min(1.3, this.crowdTarget + amount); }

  /** Rising whine while a throw charges. */
  setCharge(level: number | null): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfx) return;
    if (level === null) {
      if (this.chargeOsc) { this.chargeOsc.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03); this.chargeOsc.osc.stop(ctx.currentTime + 0.2); this.chargeOsc = undefined; }
      return;
    }
    if (!this.chargeOsc) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain).connect(this.sfx);
      osc.start();
      this.chargeOsc = { osc, gain };
    }
    this.chargeOsc.osc.frequency.setTargetAtTime(180 + level * 420, ctx.currentTime, 0.03);
    this.chargeOsc.gain.gain.setTargetAtTime(0.02 + level * 0.03, ctx.currentTime, 0.05);
  }

  tick(dt: number, playing: boolean): void {
    if (!this.ctx) return;
    this.crowdTarget = Math.max(playing ? 0.3 : 0.2, this.crowdTarget - dt * 0.25);
    this.crowdLevel += (this.crowdTarget - this.crowdLevel) * Math.min(1, dt * 4);
    this.crowdBus?.gain.setTargetAtTime(this.crowdLevel, this.ctx.currentTime, 0.1);
  }

  handle(event: MatchEvent): void {
    switch (event.type) {
      case 'whistle': this.whistle(); this.swell(0.5); break;
      case 'intro': this.swell(0.4); break;
      case 'throw':
        this.noiseBurst(event.special ? 500 : 900, 1.2, event.special ? 0.5 : 0.22, event.special ? 0.5 : 0.18 + event.power * 0.2, event.special ? 3000 : 2600);
        if (event.special) { this.tone('sawtooth', 120, 480, 0.4, 0.05); this.swell(0.6); }
        break;
      case 'hit':
        this.play(event.heavy ? 'hitHeavy' : 'hitLight', 1, event.heavy ? 0.85 : 1.1);
        this.noiseBurst(1800, 0.8, 0.08, 0.3);
        if (event.special) { this.play('hitHeavy', 1, 0.6); this.tone('sine', 90, 40, 0.5, 0.5); }
        this.swell(event.special ? 0.9 : 0.35);
        break;
      case 'catch':
        this.noiseBurst(1200, 1.5, 0.07, 0.5);
        this.tone('sine', 160, 90, 0.12, 0.35);
        if (event.perfect) { this.tone('triangle', 1320, 1320, 0.2, 0.07); this.tone('triangle', 1980, 1980, 0.25, 0.06, 0.05); }
        this.swell(event.perfect ? 0.8 : 0.5);
        break;
      case 'block': this.play('block', 0.8, 1.2); break;
      case 'bounce': this.tone('sine', 140 + Math.min(10, event.speed) * 12, 70, 0.12, Math.min(0.35, 0.05 + event.speed * 0.03)); break;
      case 'near-miss': this.noiseBurst(2400, 2, 0.18, 0.12, 900); this.swell(0.3); break;
      case 'dodge': this.noiseBurst(400, 0.7, 0.25, 0.12, 200); break;
      case 'pickup': this.tone('sine', 220, 180, 0.06, 0.12); break;
      case 'special-ready': if (event.side === 'player') { this.tone('sawtooth', 110, 440, 0.5, 0.06); this.tone('triangle', 880, 1320, 0.3, 0.05, 0.3); } break;
      case 'shot-clock': if (event.side === 'player') { this.tone('square', 880, 880, 0.08, 0.04); this.tone('square', 880, 880, 0.08, 0.04, 0.15); } break;
      case 'ko': this.swell(1.2); this.play('hitHeavy', 1, 0.7); break;
      case 'round-end': this.whistle(true); break;
      case 'sudden-death': this.buzzer(); this.swell(0.8); break;
      case 'match-end': this.buzzer(); this.swell(1.3); break;
      default: break;
    }
  }

  dispose(): void { void this.ctx?.close(); }
}
