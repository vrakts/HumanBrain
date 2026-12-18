// The browser-side controller: owns the life, the brain worker, the clock
// that decides how many minutes to run per frame, and UI-only state.

import { brainSource, presetOf, type PresetId } from '../brain/presets';
import { BrainError } from '../brain/types';
import type { CompareResult } from '../brain/compare';
import { runCompare, type CompareError } from '../brain/compareRunner';
import { WorkerBrain } from '../brain/workerBrain';
import { profileById } from '../content';
import { Driver } from '../engine/driver';
import { newLife } from '../engine/life';
import type { Command, Decision, EngineEvent, LifeState, Point } from '../engine/state';
import type { Locale } from '../i18n';
import { files, loadLife, saveLife } from '../storage';
import { randomSeed } from '../storage/seed';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { Text } from './text';

/** Game minutes per real second, per speed. Speed never changes the outcome. */
export const MINUTES_PER_SECOND = [0, 3, 14, 70] as const;
export type Speed = 0 | 1 | 2 | 3;
export type Tab = 'mind' | 'why' | 'cmd' | 'char' | 'code' | 'lab' | 'log';

/** A brain to compare: a ready-made one, the one in use, or the editor's draft. */
export type BrainChoice = PresetId | 'current' | 'draft';

export interface CompareState {
  a: BrainChoice;
  b: BrainChoice;
  seed: number;
  running: boolean;
  progress: { which: 'a' | 'b'; day: number } | null;
  result: CompareResult | null;
  /** Labels of the brains in the result. */
  labels: [string, string];
  error: string;
}

const DECISION_HISTORY = 30;

const MAX_STEPS_PER_FRAME = 240;
const BUBBLE_MS = 3500;
const SAVE_EVERY_MS = 4000;
/** Panels refresh at most this often while time runs (the scene every frame). */
const UI_EVERY_MS = 200;

type Listener = () => void;

export class Game {
  driver!: Driver;
  private brain: WorkerBrain;
  prefs: Prefs = loadPrefs();
  speed: Speed = 1;
  tab: Tab = 'mind';
  ready = false;

  /** Speech bubble, in real time. */
  bubble = { text: '', until: 0 };
  /** Last answer to an order or event, shown in the Orders tab. */
  orderMsg = '';
  /** Code tab: the editor's draft and the last load message. */
  draft = '';
  codeMsg = '';
  codeBusy = false;
  /** Line of the last brain error, to mark in the editor. */
  codeErrorLine: number | null = null;

  /** Recent decisions, newest first, for the "Why?" tab. Not saved. */
  decisions: Decision[] = [];
  /** Which recent decision the "Why?" tab shows (0 = newest). */
  whyIndex = 0;
  /** Option selected in the "Why?" tab, or null for the chosen one. */
  whyOption: string | null = null;

  compare: CompareState = { a: 'current', b: 'workaholic', seed: 0, running: false, progress: null, result: null, labels: ['', ''], error: '' };
  private cancelCompare: (() => void) | null = null;

  /** Positions before and after the last batch of steps, for smooth drawing. */
  from: Point = { x: 0, y: 0, floor: 0 };
  private acc = 0;
  private lastSave = 0;
  private lastUi = 0;
  private uiListeners = new Set<Listener>();
  private frameListeners = new Set<Listener>();

  constructor(
    makeWorker: () => Worker,
    private makeCompareWorker: () => Worker,
  ) {
    this.brain = new WorkerBrain(makeWorker);
  }

  get life(): LifeState {
    return this.driver.state;
  }

  get text(): Text {
    return Text.for(this.prefs.locale, this.life);
  }

  // ------------------------------------------------------------ lifecycle

  async start(): Promise<void> {
    let life: LifeState | null = null;
    try {
      life = await loadLife();
    } catch (e) {
      console.warn('Could not load the saved life', e);
    }
    life ??= this.freshLife();
    this.driver = new Driver(life, this.brain, {
      events: (e) => this.onEvents(e),
      brainFailed: (e) => this.onBrainFailed(e),
    }, this.safeBrain());
    await this.driver.replace(life, this.safeBrain());
    this.from = { ...life.pos };
    this.draft = life.brain.src;
    this.compare.seed = life.seed;
    this.rememberDecision();
    this.ready = true;
    this.changed();
  }

  private safeBrain() {
    return { src: brainSource('normal', this.prefs.locale), preset: 'normal' };
  }

  private freshLife(profile = 'man', name = ''): LifeState {
    const p = profileById(profile);
    const preset = p.brain as PresetId;
    return newLife({ seed: randomSeed(), profile, name, brainSrc: brainSource(preset, this.prefs.locale), preset });
  }

  async newLife(): Promise<void> {
    const old = this.life;
    const life = this.freshLife(old.profile, old.name);
    await this.driver.replace(life, this.safeBrain());
    this.from = { ...life.pos };
    this.draft = life.brain.src;
    this.orderMsg = this.codeMsg = '';
    this.bubble.until = 0;
    this.decisions = [];
    this.rememberDecision();
    this.compare.seed = life.seed;
    await this.save();
    this.changed();
  }

  async importFile(file: File): Promise<void> {
    const life = await files.import(file);
    await this.driver.replace(life, this.safeBrain());
    this.from = { ...life.pos };
    this.draft = life.brain.src;
    await this.save();
    this.changed();
  }

  exportFile(): void {
    files.export(this.life);
  }

  async save(): Promise<void> {
    this.lastSave = performance.now();
    try {
      await saveLife(this.life);
    } catch (e) {
      console.warn('Could not save', e);
    }
  }

  // ------------------------------------------------------------ clock

  /** Called every animation frame with the real seconds since the last one. */
  frame(dt: number, now: number): void {
    if (!this.ready) return;
    const life = this.life;
    if (this.speed && life.dilemma === null && !this.driver.isBusy) {
      this.acc += dt * MINUTES_PER_SECOND[this.speed];
      const n = Math.min(MAX_STEPS_PER_FRAME, Math.floor(this.acc));
      if (n > 0) {
        this.from = { ...life.pos };
        void this.driver.run(n).then(() => {
          // Stopped by a dilemma: drop the rest, the clock waits for the player.
          this.acc = this.life.dilemma !== null ? 0 : Math.max(0, this.acc - n);
          if (this.life.dilemma !== null || now - this.lastUi > UI_EVERY_MS) this.changed();
        });
      }
    }
    if (now - this.lastSave > SAVE_EVERY_MS) void this.save();
    for (const l of this.frameListeners) l();
  }

  /** 0..1, how far between the last two steps we are, for smooth movement. */
  get progress(): number {
    return this.speed ? Math.min(1, this.acc) : 1;
  }

  setSpeed(s: Speed): void {
    this.speed = s;
    this.changed();
  }

  // ------------------------------------------------------------ player

  async command(cmd: Command): Promise<EngineEvent[]> {
    const out = await this.driver.command(cmd);
    this.changed();
    return out;
  }

  async order(act: string): Promise<void> {
    const out = await this.command({ type: 'order', act });
    const r = out.find((e) => e.type === 'order');
    if (r?.type === 'order') this.orderMsg = this.text.order(r.result);
    this.changed();
  }

  async event(ev: string): Promise<void> {
    await this.command({ type: 'event', ev });
    this.orderMsg = this.text.t('order.event', { ev: this.text.k(`ev.${ev}`) });
    this.changed();
  }

  async loadBrain(src: string): Promise<boolean> {
    this.codeBusy = true;
    this.codeMsg = this.text.t('code.loading');
    this.changed();
    this.codeErrorLine = null;
    try {
      await this.driver.loadBrain(src, presetOf(src));
      this.codeMsg = this.text.t('code.ok');
      void this.save();
      return true;
    } catch (e) {
      const m = e instanceof BrainError ? e.message : String(e);
      this.codeErrorLine = e instanceof BrainError ? e.line ?? null : null;
      const where = this.codeErrorLine ? ` ${this.text.t('code.line', { line: this.codeErrorLine })}` : '';
      this.codeMsg = this.text.t('code.error', { e: this.text.brainError(m) + where });
      return false;
    } finally {
      this.codeBusy = false;
      this.changed();
    }
  }

  async loadPreset(p: PresetId): Promise<void> {
    this.draft = brainSource(p, this.prefs.locale);
    await this.loadBrain(this.draft);
  }

  setPrefs(p: Partial<Prefs>): void {
    const before = this.prefs.locale;
    this.prefs = { ...this.prefs, ...p };
    savePrefs(this.prefs);
    // Show a ready-made brain's comments in the new language.
    if (p.locale && p.locale !== before && this.life.brain.preset && this.draft === this.life.brain.src) {
      this.draft = brainSource(this.life.brain.preset as PresetId, p.locale as Locale);
    }
    this.changed();
  }

  // ------------------------------------------------------------ events

  private onEvents(events: EngineEvent[]): void {
    for (const e of events) {
      if (e.type === 'say') this.say(this.text.say(e.say));
      if (e.type === 'decision') this.rememberDecision(e.decision);
    }
  }

  private onBrainFailed(e: BrainError): void {
    this.codeMsg = this.text.t('code.reverted', { e: this.text.brainError(e.message) });
    this.draft = this.life.brain.src;
    this.changed();
  }

  private rememberDecision(d = this.life.decision): void {
    if (!d || this.decisions[0] === d) return;
    this.decisions.unshift(d);
    if (this.decisions.length > DECISION_HISTORY) this.decisions.length = DECISION_HISTORY;
    // Keep looking at the same decision if the player went back in history.
    if (this.whyIndex > 0) this.whyIndex = Math.min(this.whyIndex + 1, this.decisions.length - 1);
  }

  showDecision(index: number, option: string | null = null): void {
    this.whyIndex = Math.max(0, Math.min(index, this.decisions.length - 1));
    this.whyOption = option;
    this.changed();
  }

  // ------------------------------------------------------------ compare

  brainOf(c: BrainChoice): string {
    if (c === 'current') return this.life.brain.src;
    if (c === 'draft') return this.draft;
    return brainSource(c, this.prefs.locale);
  }

  brainLabel(c: BrainChoice): string {
    if (c === 'current') return `${this.text.t('lab.current')} (${this.text.preset(this.life.brain.preset)})`;
    if (c === 'draft') return this.text.t('lab.draft');
    return this.text.preset(c);
  }

  setCompare(p: Partial<Pick<CompareState, 'a' | 'b' | 'seed'>>): void {
    Object.assign(this.compare, p);
    this.changed();
  }

  async runCompare(days = 7): Promise<void> {
    const c = this.compare;
    if (c.running) return;
    const life = this.life;
    Object.assign(c, { running: true, progress: null, result: null, error: '', labels: [this.brainLabel(c.a), this.brainLabel(c.b)] });
    this.changed();
    const run = runCompare(this.makeCompareWorker, {
      srcA: this.brainOf(c.a), srcB: this.brainOf(c.b), seed: c.seed, profile: life.profile,
      traits: { ...life.traits }, name: life.name, days,
    }, (which, day) => { c.progress = { which, day }; this.changed(); },
    // Tests may shorten the limit.
    (globalThis as { __compareLimit?: number }).__compareLimit ?? 20_000);
    this.cancelCompare = run.cancel;
    try {
      c.result = await run.promise;
    } catch (e) {
      const err = e as CompareError;
      const who = err.which ? c.labels[err.which === 'a' ? 0 : 1] : '';
      c.error = err.message === 'cancelled' ? '' : this.text.t('lab.error', { brain: who, e: this.text.brainError(err.message) });
    } finally {
      c.running = false;
      c.progress = null;
      this.cancelCompare = null;
      this.changed();
    }
  }

  stopCompare(): void {
    this.cancelCompare?.();
  }

  say(text: string, ms = BUBBLE_MS): void {
    this.bubble = { text, until: performance.now() + ms };
  }

  // ------------------------------------------------------------ subscriptions

  onChange(l: Listener): () => void {
    this.uiListeners.add(l);
    return () => this.uiListeners.delete(l);
  }

  onFrame(l: Listener): () => void {
    this.frameListeners.add(l);
    return () => this.frameListeners.delete(l);
  }

  changed(): void {
    this.lastUi = performance.now();
    for (const l of this.uiListeners) l();
  }
}
