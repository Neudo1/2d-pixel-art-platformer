import type { SoundName, ThemeId } from "../types";

/** Efeitos e trilha sintetizados com Web Audio: nenhum arquivo para baixar. */

interface Song {
  bpm: number;
  /** Nota MIDI da tônica. */
  root: number;
  wave: OscillatorType;
  /** 32 passos (semicolcheias) em semitons a partir da tônica; null = pausa. */
  lead: (number | null)[];
  /** Fundamental de cada grupo de 8 passos. */
  bass: number[];
}

const _ = null;

// Modo mixolídio e célula rítmica 3-3-2 do baião.
const SONGS: Record<ThemeId, Song> = {
  cerrado: {
    bpm: 112,
    root: 62,
    wave: "square",
    lead: [
      7, _, 7, 9, _, 10, 9, 7, 4, _, 4, 5, _, 7, _, _, 7, _, 7, 9, _, 10, 9, 7, 5, 4, 2, 4, _, 0, _, _,
      12, _, 10, 9, _, 10, 9, 7, 9, _, 7, 5, _, 4, _, _, 5, _, 5, 7, _, 5, 4, 2, 4, 2, 0, -2, _, 0, _, _,
    ],
    bass: [0, 0, 0, -2, 5, 0, -2, 0],
  },
  mata: {
    bpm: 100,
    root: 57,
    wave: "triangle",
    lead: [
      0, _, 3, _, 7, _, 5, 3, _, _, 5, _, 3, _, _, _, 0, _, 3, _, 7, _, 10, 7, _, _, 5, _, 7, _, _, _,
      12, _, 10, _, 7, _, 5, 7, _, _, 3, _, 5, _, _, _, 3, _, 5, 3, 0, _, -2, _, 0, _, _, _, _, _, _, _,
    ],
    bass: [0, 0, -4, -2, 0, 3, -2, 0],
  },
  gruta: {
    bpm: 88,
    root: 60,
    wave: "sine",
    lead: [
      12, _, _, 7, _, _, 3, _, 8, _, _, 7, _, _, _, _, 12, _, _, 7, _, _, 3, _, 5, _, _, 2, _, _, _, _,
      15, _, _, 12, _, _, 8, _, 14, _, _, 10, _, _, 7, _, 12, _, 8, _, 7, _, 3, _, 2, _, _, _, 0, _, _, _,
    ],
    bass: [0, -4, 0, -5, -4, -2, -4, 0],
  },
  serra: {
    bpm: 120,
    root: 59,
    wave: "square",
    lead: [
      0, _, 0, 7, _, _, 5, 7, 10, _, 9, 7, _, 5, _, _, 3, _, 3, 7, _, _, 5, 3, 2, _, 3, 2, _, -2, _, _,
      12, _, 10, 12, _, _, 7, _, 9, _, 7, 5, _, 7, _, _, 3, _, 5, 7, _, 5, 3, 2, 0, _, _, 0, _, _, _, _,
    ],
    bass: [0, -2, 3, -2, 0, 5, 3, 0],
  },
  queimada: {
    bpm: 138,
    root: 57,
    wave: "sawtooth",
    lead: [
      0, _, 0, 1, _, 0, 4, _, 0, _, 0, 1, _, 5, 4, 1, 0, _, 0, 1, _, 0, 7, _, 8, 7, 5, 4, _, 1, _, _,
      12, _, 8, 7, _, 8, 12, _, 10, _, 8, 7, _, 5, 4, _, 5, 4, 1, 5, 4, 1, 0, _, 1, _, 1, 0, _, 0, _, _,
    ],
    bass: [0, 0, 0, 1, 5, 3, 1, 0],
  },
};

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class AudioEngine {
  muted = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private song: Song | null = null;
  private step = 0;
  private nextTime = 0;
  private timer = 0;

  /** Navegadores só liberam áudio depois de um gesto; chame a partir de um clique ou tecla. */
  unlock() {
    if (this.ctx) return;
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  setMusic(theme: ThemeId | null) {
    const song = theme ? SONGS[theme] : null;
    if (song === this.song) return;
    this.song = song;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.05;
  }

  suspend(on: boolean) {
    if (on) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  destroy() {
    clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(type: OscillatorType, from: number, to: number, at: number, dur: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  private hiss(at: number, dur: number, vol: number, freq: number) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noise;
    f.type = "bandpass";
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(at);
    s.stop(at + dur);
  }

  private schedule() {
    const c = this.ctx;
    if (!c || !this.song || c.state !== "running") return;
    const s = this.song;
    const dur = 60 / s.bpm / 4;
    // Se a aba ficou parada, retoma do agora em vez de tocar o atraso acumulado.
    if (this.nextTime < c.currentTime - 0.2) this.nextTime = c.currentTime + 0.05;
    while (this.nextTime < c.currentTime + 0.16) {
      const t = this.nextTime;
      const note = s.lead[this.step % s.lead.length];
      if (note !== null) this.tone(s.wave, hz(s.root + note), hz(s.root + note), t, dur * 1.9, s.wave === "sawtooth" ? 0.05 : s.wave === "square" ? 0.055 : 0.13);
      const beat = this.step % 8;
      const root = s.root - 24 + s.bass[Math.floor(this.step / 8) % s.bass.length];
      if (beat === 0 || beat === 3) this.tone("triangle", hz(root), hz(root), t, dur * 2.6, 0.2);
      if (beat === 6) this.tone("triangle", hz(root + 7), hz(root + 7), t, dur * 1.8, 0.16);
      // Zabumba e triângulo.
      if (beat === 0 || beat === 3) this.tone("sine", 120, 45, t, 0.12, 0.2);
      this.hiss(t, beat % 4 === 2 ? 0.09 : 0.03, beat % 4 === 2 ? 0.045 : 0.02, 7500);
      this.nextTime += dur;
      this.step++;
    }
  }

  play(name: SoundName) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== "running") return;
    const t = c.currentTime;
    const seq = (notes: number[], gap: number, dur: number, vol = 0.12, type: OscillatorType = "square") =>
      notes.forEach((n, i) => this.tone(type, hz(n), hz(n), t + i * gap, dur, vol));
    switch (name) {
      case "jump": this.tone("square", 260, 560, t, 0.13, 0.08); break;
      case "coin": seq([83, 88], 0.06, 0.14, 0.07); break;
      case "stomp": this.tone("square", 320, 90, t, 0.13, 0.14); this.hiss(t, 0.08, 0.2, 900); break;
      case "howl": this.tone("triangle", 420, 880, t, 0.16, 0.25); this.tone("triangle", 880, 640, t + 0.15, 0.22, 0.2); break;
      case "hurt": this.tone("sawtooth", 420, 110, t, 0.24, 0.14); break;
      case "die": seq([67, 64, 60, 55, 50], 0.11, 0.2, 0.13); break;
      case "item": seq([67, 71, 74, 79], 0.06, 0.14); break;
      case "flower": seq([74, 78, 81, 86, 90], 0.07, 0.26, 0.1, "triangle"); break;
      case "life": seq([72, 76, 79, 84, 79, 84], 0.08, 0.16); break;
      case "block": this.tone("square", 180, 120, t, 0.08, 0.13); break;
      case "crate": this.hiss(t, 0.2, 0.5, 700); this.tone("square", 150, 60, t, 0.12, 0.1); break;
      case "spring": this.tone("sine", 200, 900, t, 0.26, 0.22); break;
      case "checkpoint": seq([69, 74, 78], 0.09, 0.22, 0.1); break;
      case "clear": seq([62, 66, 69, 74, 72, 74, 78, 81], 0.1, 0.24, 0.13); break;
      case "spit": this.tone("square", 500, 180, t, 0.1, 0.07); break;
      case "bossHit": this.tone("sawtooth", 220, 60, t, 0.4, 0.2); this.hiss(t, 0.3, 0.4, 400); break;
      case "bossDie": seq([57, 53, 50, 45, 41, 38], 0.16, 0.4, 0.16, "sawtooth"); this.hiss(t, 0.5, 0.5, 300); break;
      case "select": this.tone("square", 520, 700, t, 0.07, 0.06); break;
    }
  }
}
