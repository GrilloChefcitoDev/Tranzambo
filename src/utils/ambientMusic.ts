import type { MusicGenre } from '../types';

export interface GenreMeta {
  id: MusicGenre;
  name: string;
  tempoBpm: number;
  description: string;
}

export const MUSIC_GENRES: GenreMeta[] = [
  {
    id: 'lofi',
    name: 'Lo-Fi de Taller',
    tempoBpm: 78,
    description: 'Acordes cálidos de piano eléctrico y pulso suave para concentrarse.',
  },
  {
    id: 'salsa',
    name: 'Salsa y Clave',
    tempoBpm: 108,
    description: 'Patrón de clave 3-2, bajo tumbao y montuno latino vibrante.',
  },
  {
    id: 'pop',
    name: 'Pop Luminoso',
    tempoBpm: 112,
    description: 'Melodías frescas con sintetizador ligero y base rítmica clara.',
  },
  {
    id: 'rock',
    name: 'Rock Indie',
    tempoBpm: 120,
    description: 'Quintas cálidas de guitarra sintetizada, bajo sólido y batería enérgica.',
  },
  {
    id: 'classical',
    name: 'Piano Minimalista',
    tempoBpm: 72,
    description: 'Arpegios acústicos serenos inspirados en música de cámara.',
  },
  {
    id: 'ambient',
    name: 'Ambiente Profundo',
    tempoBpm: 60,
    description: 'Capas armónicas envolventes y texturas suaves sin percusión brusca.',
  },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private isPlaying = false;
  private genre: MusicGenre = 'lofi';
  private volume = 0.28;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setGenre(genre: MusicGenre): void {
    this.genre = genre;
    if (this.isPlaying) {
      this.stop();
      this.start();
    }
  }

  public getGenre(): MusicGenre {
    return this.genre;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.step = 0;

    const meta = MUSIC_GENRES.find((g) => g.id === this.genre) ?? MUSIC_GENRES[0];
    const stepDurationMs = (60 / meta.tempoBpm / 2) * 1000; // Eighth-note grid

    this.scheduleStep();
    this.timerId = window.setInterval(() => {
      if (this.isPlaying) {
        this.scheduleStep();
      }
    }, stepDurationMs);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainAmount: number,
    delay = 0,
    filterFreq = 1800
  ): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainAmount, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(master);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playPercussion(kind: 'kick' | 'hat' | 'clave' | 'snare'): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;

    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === 'clave') {
      this.playTone(2150, 0.055, 'triangle', 0.11, 0, 3500);
    } else if (kind === 'hat') {
      this.playTone(6200, 0.04, 'square', 0.025, 0, 7000);
    } else if (kind === 'snare') {
      this.playTone(210, 0.09, 'triangle', 0.1, 0, 1200);
    }
  }

  private scheduleStep(): void {
    const s = this.step % 16;
    this.step += 1;

    switch (this.genre) {
      case 'lofi': {
        // Warm Maj7 / Min7 Rhodes progression
        const chords = [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 349.23], // G7
        ];
        if (s % 8 === 0) {
          const chord = chords[Math.floor((this.step / 8) % chords.length)];
          chord.forEach((f, idx) => this.playTone(f, 1.4, 'sine', 0.075, idx * 0.03, 1200));
        }
        if (s % 4 === 0) this.playPercussion('kick');
        if (s % 4 === 2) this.playPercussion('hat');
        if (s === 4 || s === 12) this.playPercussion('snare');
        break;
      }

      case 'salsa': {
        // 3-2 Clave pattern on 16-step grid: 0, 3, 6, 10, 12
        if ([0, 3, 6, 10, 12].includes(s)) {
          this.playPercussion('clave');
        }
        // Tumbao bassline (C - G - C - G)
        const bassNotes: Record<number, number> = {
          0: 130.81,
          3: 196.0,
          6: 196.0,
          8: 146.83,
          11: 196.0,
          14: 130.81,
        };
        if (bassNotes[s]) {
          this.playTone(bassNotes[s], 0.28, 'triangle', 0.16, 0, 650);
        }
        // Montuno piano hits
        const montuno: Record<number, number[]> = {
          0: [261.63, 329.63],
          2: [392.0, 523.25],
          5: [329.63, 440.0],
          8: [293.66, 349.23],
          10: [392.0, 493.88],
          13: [349.23, 440.0],
        };
        if (montuno[s]) {
          montuno[s].forEach((f) => this.playTone(f, 0.22, 'triangle', 0.07, 0, 2200));
        }
        break;
      }

      case 'pop': {
        const arp = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 880.0, 783.99];
        if (s % 2 === 0) {
          this.playTone(arp[(s / 2) % arp.length], 0.24, 'triangle', 0.08, 0, 2600);
        }
        if (s % 4 === 0) this.playPercussion('kick');
        if (s === 4 || s === 12) this.playPercussion('snare');
        if (s % 2 === 1) this.playPercussion('hat');
        if (s % 4 === 0) {
          const bass = s < 8 ? 130.81 : 174.61;
          this.playTone(bass, 0.35, 'sawtooth', 0.07, 0, 480);
        }
        break;
      }

      case 'rock': {
        const roots = [110.0, 110.0, 146.83, 164.81]; // A2, A2, D3, E3
        const root = roots[Math.floor((this.step / 4) % roots.length)];
        if (s % 2 === 0) {
          this.playTone(root, 0.24, 'sawtooth', 0.075, 0, 950);
          this.playTone(root * 1.5, 0.22, 'sawtooth', 0.05, 0, 1400);
        }
        if (s === 0 || s === 6 || s === 8) this.playPercussion('kick');
        if (s === 4 || s === 12) this.playPercussion('snare');
        if (s % 2 === 0) this.playPercussion('hat');
        break;
      }

      case 'classical': {
        const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 349.23, 440.0, 523.25, 440.0, 349.23];
        if (s % 2 === 0) {
          const idx = Math.floor(this.step / 2) % notes.length;
          this.playTone(notes[idx], 0.85, 'sine', 0.1, 0, 1900);
        }
        if (s === 0 || s === 8) {
          this.playTone(130.81, 1.4, 'sine', 0.09, 0, 600);
        }
        break;
      }

      case 'ambient': {
        const pads = [
          [196.0, 293.66, 392.0],
          [174.61, 261.63, 349.23],
        ];
        if (s === 0) {
          const pad = pads[Math.floor(this.step / 16) % pads.length];
          pad.forEach((f) => this.playTone(f, 3.2, 'sine', 0.055, 0, 800));
        }
        if (s === 6 || s === 13) {
          this.playTone(587.33, 1.2, 'sine', 0.035, 0, 1400);
        }
        break;
      }
    }
  }

  // Short crisp UI/game sound effects (independent of ambient playback)
  public playTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.025);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.035);
  }

  public playVictoryChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playMoveClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  }
}

export const ambientAudio = new AmbientAudioEngine();
