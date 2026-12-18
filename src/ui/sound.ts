// Small sound effects, made on the fly with Web Audio (no files, works offline).
// Nothing plays until the player has interacted with the page, as browsers require.

export type Cue = 'dilemma' | 'good' | 'bad' | 'fight' | 'decline' | 'blip';

type Note = [freq: number, start: number, length: number, wave?: OscillatorType];

const CUES: Record<Cue, { notes: Note[]; gain: number }> = {
  dilemma: { gain: 0.12, notes: [[660, 0, 0.12], [880, 0.12, 0.2]] },
  good: { gain: 0.1, notes: [[523, 0, 0.1, 'triangle'], [659, 0.09, 0.1, 'triangle'], [784, 0.18, 0.1, 'triangle'], [1047, 0.27, 0.25, 'triangle']] },
  bad: { gain: 0.1, notes: [[392, 0, 0.18, 'triangle'], [330, 0.16, 0.18, 'triangle'], [262, 0.32, 0.35, 'triangle']] },
  fight: { gain: 0.05, notes: [[110, 0, 0.12, 'square'], [98, 0.13, 0.12, 'square'], [110, 0.26, 0.2, 'square']] },
  decline: { gain: 0.08, notes: [[520, 0, 0.1], [390, 0.1, 0.18]] },
  blip: { gain: 0.035, notes: [[1200, 0, 0.05]] },
};

export class Sound {
  private ctx: AudioContext | null = null;
  private armed = false;
  private last = 0;

  constructor(public enabled: boolean) {
    // Browsers only allow audio after a user gesture.
    const arm = () => { this.armed = true; };
    addEventListener('pointerdown', arm, { once: true });
    addEventListener('keydown', arm, { once: true });
  }

  play(cue: Cue): void {
    if (!this.enabled || !this.armed) return;
    const now = performance.now();
    // Never a wall of sound at high speed.
    if (now - this.last < (cue === 'blip' ? 700 : 250)) return;
    this.last = now;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      const c = this.ctx;
      const { notes, gain } = CUES[cue];
      const t0 = c.currentTime + 0.01;
      for (const [f, s, len, wave] of notes) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = wave ?? 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + s);
        g.gain.linearRampToValueAtTime(gain, t0 + s + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + len);
        o.connect(g).connect(c.destination);
        o.start(t0 + s);
        o.stop(t0 + s + len + 0.02);
      }
    } catch {
      // No audio available: stay silent.
    }
  }
}
