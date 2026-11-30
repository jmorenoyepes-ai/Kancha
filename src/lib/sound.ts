"use client";
// Motor de sonido sintetizado (WebAudio). Nada se reproduce hasta que el usuario activa el sonido.
import { create } from "zustand";
import { persist } from "zustand/middleware";

type SoundState = { enabled: boolean; toggle: () => void };

export const useSound = create<SoundState>()(
  persist(
    (set, get) => ({
      enabled: false,
      toggle: () => {
        const next = !get().enabled;
        set({ enabled: next });
        if (next) {
          engine.resume();
          engine.startCrowd();
        } else engine.stopCrowd();
      },
    }),
    { name: "kancha-sound" },
  ),
);

class Engine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  crowd: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
  noiseBuf: AudioBuffer | null = null;

  private ensure() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 3;
      this.noiseBuf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = this.noiseBuf.getChannelData(c);
        let last = 0;
        for (let i = 0; i < len; i++) {
          // ruido "marrón" suave
          last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
          d[i] = last * 3.5;
        }
      }
    }
    return this.ctx;
  }

  resume() {
    this.ensure()?.resume();
  }

  get on() {
    return useSound.getState().enabled;
  }

  startCrowd() {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.crowd || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 650;
    bp.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2.5);
    // ondulación lenta: la tribuna respira
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(bp).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.crowd = { src, gain, lfo };
  }

  stopCrowd() {
    if (!this.crowd || !this.ctx) return;
    const { src, gain, lfo } = this.crowd;
    gain.gain.cancelScheduledValues(this.ctx.currentTime);
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    setTimeout(() => {
      src.stop();
      lfo.stop();
    }, 1500);
    this.crowd = null;
  }

  /** Grito de la tribuna (gol) */
  roar(intensity = 1) {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 0.4;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.55 * intensity, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 2.8);
  }

  /** Lamento de la tribuna (fallo / gol en contra) */
  groan() {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, ctx.currentTime);
    lp.frequency.linearRampToValueAtTime(250, ctx.currentTime + 1.2);
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 1.6);
  }

  /** Patada al balón */
  kick() {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.2);
  }

  /** Silbato del árbitro: dos trinos */
  whistle(times = 1) {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master) return;
    for (let k = 0; k < times; k++) {
      const t = ctx.currentTime + k * 0.42;
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = 2800;
      const trill = ctx.createOscillator();
      trill.frequency.value = 38;
      const trillGain = ctx.createGain();
      trillGain.gain.value = 140;
      trill.connect(trillGain).connect(o.frequency);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2900;
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.setValueAtTime(0.12, t + 0.28);
      g.gain.linearRampToValueAtTime(0, t + 0.34);
      o.connect(bp).connect(g).connect(this.master);
      o.start(t);
      trill.start(t);
      o.stop(t + 0.36);
      trill.stop(t + 0.36);
    }
  }

  /** Clic sutil de interfaz */
  tick() {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  /** Atajada: golpe sordo de guante */
  save() {
    const ctx = this.ensure();
    if (!this.on || !ctx || !this.master || !this.noiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(1.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 0.2);
    this.kick();
  }
}

export const engine = new Engine();
export const sfx = engine;
