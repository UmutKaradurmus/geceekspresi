// A quiet night on the line: wheels over rail joints, brushes and an upright bass in the lounge, a far whistle.
import { createAudioShell, type AudioHost } from './shell';
import type { Voices } from './voices';

export type Effect = 'tap' | 'page' | 'scratch' | 'tick' | 'walk' | 'search' | 'right' | 'wrong' | 'win' | 'lose';

const BEAT = 0.66;
/** Four bars round and round: D minor, G, C, A. Bass walks, the vibraphone answers now and then. */
const BASS = [[73.4, 87.3, 110, 116.5], [98, 123.5, 146.8, 138.6], [130.8, 110, 98, 116.5], [110, 138.6, 164.8, 77.8]];
const CHORDS = [[293.7, 349.2, 440, 523.3], [246.9, 349.2, 440, 493.9], [261.6, 329.6, 392, 493.9], [277.2, 329.6, 392, 466.2]];

class Lounge {
  private timer: number | undefined;
  private next = 0;
  private beat = 0;
  constructor(private readonly v: Voices, private readonly host: AudioHost) {}

  start(): void {
    if (this.timer !== undefined) return;
    this.next = this.v.ctx.currentTime + 0.1;
    this.timer = this.host.setInterval(() => this.schedule(), 120);
    this.schedule();
  }
  pause(): void {
    if (this.timer !== undefined) this.host.clearInterval(this.timer);
    this.timer = undefined;
  }
  destroy(): void { this.pause(); }

  private schedule(): void {
    const now = this.v.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + 0.4) {
      this.playBeat(this.next - now);
      this.next += BEAT;
      this.beat++;
    }
  }

  private playBeat(at: number): void {
    const v = this.v, b = this.beat;
    const bar = Math.floor(b / 4) % 4, step = b % 4;
    // Two bogies over a joint: da-dum ... da-dum.
    const joint = (delay: number, level: number): void => {
      v.play(150, level, 0.07, at + delay, 90, 0.003, 'noise');
      v.play(70, level * 0.8, 0.09, at + delay, 48);
    };
    joint(step % 2 ? BEAT * 0.16 : 0, step % 2 ? 0.075 : 0.11);
    joint((step % 2 ? BEAT * 0.16 : 0) + 0.11, 0.055);
    // Brushes, swung.
    v.play(5200, 0.018, 0.3, at, 3600, 0.09, 'noise');
    v.play(7200, 0.012, 0.09, at + BEAT * 0.66, 7200, 0.004, 'noise');
    // The first eight bars of every sixteen are just the train.
    const phrase = Math.floor(b / 32) % 3;
    if (phrase === 0 && b < 32) return;
    v.play(BASS[bar]![step]!, 0.085, 0.6, at, BASS[bar]![step]!, 0.015, 'triangle');
    if (step === 1 && phrase !== 1) CHORDS[bar]!.forEach((f, i) => v.play(f, 0.014, 1.9, at + i * 0.045 + BEAT * 0.66, f, 0.01));
    if (step === 3 && (b * 7) % 11 < 4) v.play(CHORDS[bar]![(b * 3) % 4]! * 2, 0.014, 1.4, at + BEAT * 0.33);
    if (b % 67 === 41) this.whistle(at);
  }

  private whistle(at: number): void {
    for (const f of [587, 740]) this.v.play(f * 0.97, 0.016, 2.1, at, f, 0.5, 'triangle');
  }

  effect(kind: Effect): void {
    const v = this.v;
    const note = (f: number, level: number, length: number, delay = 0, wave: OscillatorType = 'sine'): void => v.play(f, level, length, delay, f, 0.006, wave);
    switch (kind) {
      case 'tap': v.play(900, 0.06, 0.05, 0, 420, 0.002, 'triangle'); break;
      case 'page': v.play(2400, 0.07, 0.22, 0, 900, 0.05, 'noise'); break;
      case 'scratch':
        // A pen across paper.
        for (let i = 0; i < 6; i++) v.play(3000 + (i % 3) * 900, 0.045, 0.06, i * 0.07, 4200, 0.008, 'noise');
        break;
      case 'tick': v.play(1900, 0.022, 0.025, 0, 1700, 0.001, 'triangle'); break;
      case 'walk':
        for (let i = 0; i < 3; i++) { v.play(190, 0.11, 0.08, i * 0.19, 90, 0.003, 'noise'); note(120 - i * 8, 0.05, 0.07, i * 0.19); }
        break;
      case 'search':
        v.play(700, 0.08, 0.3, 0, 1600, 0.04, 'noise');
        note(1318, 0.035, 0.7, 0.28); note(1760, 0.028, 0.8, 0.36);
        break;
      case 'right': [523, 659, 784, 1047].forEach((f, i) => note(f, 0.07, 0.7, i * 0.08, 'triangle')); break;
      case 'wrong': note(196, 0.11, 0.4, 0, 'triangle'); note(185, 0.11, 0.6, 0.16, 'triangle'); break;
      case 'win':
        this.whistle(0);
        [392, 494, 587, 784, 988].forEach((f, i) => note(f, 0.06, 1.6, 0.4 + i * 0.13, 'triangle'));
        break;
      case 'lose': [330, 311, 262, 220].forEach((f, i) => v.play(f, 0.07, 1.2, i * 0.34, f * 0.97, 0.05, 'triangle')); break;
    }
  }
}

export function createAudio() {
  const shell = createAudioShell((v, host) => new Lounge(v, host));
  return {
    shell,
    effect(kind: Effect): void { shell.score?.effect(kind); },
  };
}
