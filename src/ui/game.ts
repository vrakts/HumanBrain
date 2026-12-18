// The browser-side controller: owns the life, the brain worker, the clock
// that decides how many minutes to run per frame, and UI-only state.

import { brainSource, presetOf, type PresetId } from '../brain/presets';
import { BrainError } from '../brain/types';
import type { CompareResult } from '../brain/compare';
import { runCompare, type CompareError } from '../brain/compareRunner';
import { WorkerBrain } from '../brain/workerBrain';
import { profileById, type Appearance, type RelationKind } from '../content';
import { Driver } from '../engine/driver';
import { newLife } from '../engine/life';
import type { Command, Decision, EngineEvent, LifeState, LogEntry, Person, Point } from '../engine/state';
import type { Locale } from '../i18n';
import { deleteLife, files, listLives, loadCurrent, loadLifeById, newLifeId, saveLife, type LifeMeta } from '../storage';
import { randomSeed } from '../storage/seed';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { Pwa } from './pwa';
import { Sound, type Cue } from './sound';
import { Text } from './text';

/** Game minutes per real second, per speed. Speed never changes the outcome. */
export const MINUTES_PER_SECOND = [0, 3, 14, 70] as const;
export type Speed = 0 | 1 | 2 | 3;
export type Tab = 'mind' | 'why' | 'week' | 'cmd' | 'char' | 'code' | 'lab' | 'log';

/** A brain to compare: a ready-made one, the one in use, or the editor's draft. */
export type BrainChoice = PresetId | 'current' | 'draft';

export interface CompareState {
  a: BrainChoice;
  b: BrainChoice;
  seed: number;
  running: boolean;
  progress: { which: 'a' | 'b'; day: number } | null;
  result: CompareResult | null;
  /** Labels of the brains in the result, and whose brain it was. */
  labels: [string, string];
  who: string;
  error: string;
}

/** Someone moving in, as the player sets them up. */
export interface NewcomerSpec {
  profile: string;
  name: string;
  appearance: Appearance;
  relation: RelationKind;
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

  /** The person the panels show and orders go to. */
  who = 'p0';

  /** Weekly review: which week is shown (null = the latest), and how many were seen. */
  week: number | null = null;
  weeksSeen = 0;

  /** Speech bubbles, per person, in real time. */
  bubbles: Record<string, { text: string; until: number }> = {};
  /** Last answer to an order or event, shown in the Orders tab. */
  orderMsg = '';
  /** Code tab: the editor's draft (for the selected person) and the last load message. */
  draft = '';
  codeMsg = '';
  codeBusy = false;
  /** Line of the last brain error, to mark in the editor. */
  codeErrorLine: number | null = null;

  /** Recent decisions per person, newest first, for the "Why?" tab. Not saved. */
  decisions: Record<string, Decision[]> = {};
  /** Which recent decision the "Why?" tab shows (0 = newest). */
  whyIndex = 0;
  /** Option selected in the "Why?" tab, or null for the chosen one. */
  whyOption: string | null = null;

  compare: CompareState = { a: 'current', b: 'workaholic', seed: 0, running: false, progress: null, result: null, labels: ['', ''], who: 'p0', error: '' };
  private cancelCompare: (() => void) | null = null;

  /** Positions before the last batch of steps, per person, for smooth drawing. */
  from: Record<string, Point> = {};
  private acc = 0;
  private lastSave = 0;
  private lastUi = 0;
  private uiListeners = new Set<Listener>();
  private frameListeners = new Set<Listener>();

  readonly sound: Sound;
  readonly pwa: Pwa;
  /** Newest journal line already heard, to play cues for new ones only. */
  private heard: LogEntry | undefined;

  constructor(
    makeWorker: () => Worker,
    private makeCompareWorker: () => Worker,
  ) {
    this.brain = new WorkerBrain(makeWorker);
    this.sound = new Sound(this.prefs.sound);
    this.pwa = new Pwa(() => this.changed());
  }

  /** Saves, then switches to the new version of the app. */
  async updateApp(): Promise<void> {
    await this.save();
    this.pwa.update();
  }

  /** Plays the most important cue among journal lines written since last time. */
  private listen(): void {
    const log = this.life.log;
    const fresh: LogEntry[] = [];
    for (const l of log) { if (l === this.heard) break; fresh.push(l); }
    this.heard = log[0];
    const kinds = new Set<string>(fresh.map((l) => l.msg.k));
    const good = ['promoted', 'hired', 'goalDone', 'rebuy', 'joined'];
    const bad = ['fired', 'bailiff', 'letter', 'warned', 'accident', 'rentShort'];
    let cue: Cue | null = null;
    if (kinds.has('fight')) cue = 'fight';
    else if (bad.some((k) => kinds.has(k))) cue = 'bad';
    else if (good.some((k) => kinds.has(k))) cue = 'good';
    else if (kinds.has('declined')) cue = 'decline';
    else if (kinds.has('start') && this.speed > 0 && this.speed < 3) cue = 'blip';
    if (cue) this.sound.play(cue);
  }

  setSound(on: boolean): void {
    this.sound.enabled = on;
    this.setPrefs({ sound: on });
  }

  get life(): LifeState {
    return this.driver.state;
  }

  /** The selected person. */
  get me(): Person {
    return this.life.people.find((p) => p.id === this.who) ?? this.life.people[0]!;
  }

  /** Words for the selected person (gender, default name). */
  get text(): Text {
    return Text.for(this.prefs.locale, this.life, this.me);
  }

  /** Words about a given person. */
  textFor(p: Person): Text {
    return Text.for(this.prefs.locale, this.life, p);
  }

  // ------------------------------------------------------------ lifecycle

  /** Which saved life is being played, and all saved lives. */
  lifeId = '';
  lives: LifeMeta[] = [];
  /** True on the very first visit (no saved life): show the introduction. */
  firstVisit = false;
  /** Open dialog, if any. */
  dialog: 'lives' | 'intro' | null = null;

  openDialog(d: 'lives' | 'intro' | null): void {
    this.dialog = d;
    this.changed();
  }

  async start(): Promise<void> {
    let life: LifeState | null = null;
    try {
      const cur = await loadCurrent();
      if (cur) { life = cur.life; this.lifeId = cur.id; }
    } catch (e) {
      console.warn('Could not load the saved life', e);
    }
    if (!life) {
      life = this.freshLife();
      this.lifeId = newLifeId();
      this.firstVisit = true;
    }
    this.driver = new Driver(life, this.brain, {
      events: (e) => this.onEvents(e),
      brainFailed: (e, who) => this.onBrainFailed(e, who),
    }, this.safeBrain());
    await this.driver.replace(life, this.safeBrain());
    this.afterSwap();
    this.ready = true;
    if (!this.prefs.introSeen) this.dialog = 'intro';
    await this.save();
    this.changed();
  }

  async refreshLives(): Promise<void> {
    await this.save();
    try {
      this.lives = await listLives();
    } catch {
      this.lives = [];
    }
    this.changed();
  }

  /** Saves this life and continues another one. */
  async switchLife(id: string): Promise<void> {
    if (id === this.lifeId) return;
    await this.save();
    const life = await loadLifeById(id);
    if (!life) return;
    await this.swapTo(id, life);
  }

  async deleteLife(id: string): Promise<void> {
    await deleteLife(id);
    if (id === this.lifeId) {
      const rest = (await listLives()).filter((m) => m.id !== id);
      const next = rest[0] && (await loadLifeById(rest[0].id));
      if (next) await this.swapTo(rest[0]!.id, next);
      else await this.swapTo(newLifeId(), this.freshLife());
    }
    await this.refreshLives();
  }

  private async swapTo(id: string, life: LifeState): Promise<void> {
    await this.driver.replace(life, this.safeBrain());
    this.lifeId = id;
    this.afterSwap();
    this.orderMsg = this.codeMsg = '';
    this.bubbles = {};
    await this.save();
    await this.refreshLives();
  }

  private afterSwap(): void {
    const life = this.life;
    this.who = life.people[0]!.id;
    this.from = Object.fromEntries(life.people.map((p) => [p.id, { ...p.pos }]));
    this.draft = this.me.brain.src;
    this.compare.seed = life.seed;
    this.decisions = {};
    this.whyIndex = 0;
    this.week = null;
    this.weeksSeen = this.weeksDone;
    this.heard = life.log[0];
    for (const p of life.people) this.rememberDecision(p.id, p.decision);
  }

  private safeBrain() {
    return { src: brainSource('normal', this.prefs.locale), preset: 'normal' };
  }

  private freshLife(profile = 'man', name = ''): LifeState {
    const preset = profileById(profile).brain as PresetId;
    return newLife({ seed: randomSeed(), profile, name, brainSrc: brainSource(preset, this.prefs.locale), preset });
  }

  /** A new life in a new slot; the current one stays saved. */
  async newLife(profile?: string): Promise<void> {
    await this.save();
    const first = this.life.people[0]!;
    await this.swapTo(newLifeId(), this.freshLife(profile ?? first.profile, profile ? '' : first.name));
  }

  /** An imported file becomes a new saved life. */
  async importFile(file: File): Promise<void> {
    const life = await files.import(file);
    await this.save();
    await this.swapTo(newLifeId(), life);
  }

  exportFile(): void {
    files.export(this.life, this.life.people.map((p) => this.text.name(p)).join('-').toLowerCase() || undefined);
  }

  async save(): Promise<void> {
    this.lastSave = performance.now();
    if (!this.lifeId) return;
    try {
      await saveLife(this.lifeId, this.life);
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
        for (const p of life.people) this.from[p.id] = { ...p.pos };
        void this.driver.run(n).then(() => {
          // Stopped by a dilemma: drop the rest, the clock waits for the player.
          this.acc = this.life.dilemma !== null ? 0 : Math.max(0, this.acc - n);
          this.listen();
          if (this.life.dilemma !== null) this.sound.play('dilemma');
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

  /** Number of finished weeks. */
  get weeksDone(): number {
    const d = this.life.days.at(-1)?.day ?? 0;
    return Math.floor(d / 7);
  }

  /** A finished week the player has not looked at yet. */
  get newWeek(): boolean {
    return this.weeksDone > this.weeksSeen;
  }

  setTab(t: Tab): void {
    this.tab = t;
    if (t === 'week') this.weeksSeen = this.weeksDone;
    this.changed();
  }

  select(who: string): void {
    if (who === this.who || !this.life.people.some((p) => p.id === who)) return;
    this.who = who;
    this.draft = this.me.brain.src;
    this.codeMsg = this.orderMsg = '';
    this.codeErrorLine = null;
    this.whyIndex = 0;
    this.whyOption = null;
    this.changed();
  }

  // ------------------------------------------------------------ player

  async command(cmd: Command): Promise<EngineEvent[]> {
    const out = await this.driver.command(cmd);
    this.listen();
    if (out.some((e) => e.type === 'dilemma')) this.sound.play('dilemma');
    this.changed();
    return out;
  }

  async order(act: string): Promise<void> {
    const out = await this.command({ type: 'order', act, who: this.who });
    const r = out.find((e) => e.type === 'order');
    if (r?.type === 'order') this.orderMsg = this.text.order(r.result);
    this.changed();
  }

  async event(ev: string): Promise<void> {
    await this.command({ type: 'event', ev, who: this.who });
    this.orderMsg = this.text.t('order.event', { ev: this.text.k(`ev.${ev}`) });
    this.changed();
  }

  async moveIn(n: NewcomerSpec): Promise<void> {
    const preset = profileById(n.profile).brain as PresetId;
    await this.command({
      type: 'moveIn',
      relation: n.relation,
      spec: { profile: n.profile, name: n.name, appearance: n.appearance, brainSrc: brainSource(preset, this.prefs.locale), preset },
    });
    const p = this.life.people.at(-1)!;
    this.from[p.id] = { ...p.pos };
    this.rememberDecision(p.id, p.decision);
  }

  async moveOut(who: string): Promise<void> {
    await this.command({ type: 'moveOut', who });
    if (!this.life.people.some((p) => p.id === this.who)) this.select(this.life.people[0]!.id);
    this.who = this.life.people.some((p) => p.id === this.who) ? this.who : this.life.people[0]!.id;
    this.draft = this.me.brain.src;
    this.changed();
  }

  async loadBrain(src: string): Promise<boolean> {
    this.codeBusy = true;
    this.codeMsg = this.text.t('code.loading');
    this.codeErrorLine = null;
    this.changed();
    try {
      await this.driver.loadBrain(src, presetOf(src), this.who);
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
    const me = this.me;
    if (p.locale && p.locale !== before && me.brain.preset && this.draft === me.brain.src) {
      this.draft = brainSource(me.brain.preset as PresetId, p.locale as Locale);
    }
    this.changed();
  }

  // ------------------------------------------------------------ events

  private onEvents(events: EngineEvent[]): void {
    for (const e of events) {
      if (e.type === 'say') {
        const p = this.life.people.find((x) => x.id === e.who);
        if (p) this.say(p.id, this.textFor(p).say(e.say));
      }
      if (e.type === 'decision') this.rememberDecision(e.who, e.decision);
    }
  }

  private onBrainFailed(e: BrainError, who: string): void {
    if (who !== this.who) return;
    this.codeMsg = this.text.t('code.reverted', { e: this.text.brainError(e.message) });
    this.draft = this.me.brain.src;
    this.changed();
  }

  private rememberDecision(who: string, d: Decision | null): void {
    if (!d) return;
    const list = (this.decisions[who] ??= []);
    if (list[0] === d) return;
    list.unshift(d);
    if (list.length > DECISION_HISTORY) list.length = DECISION_HISTORY;
    // Keep looking at the same decision if the player went back in history.
    if (who === this.who && this.whyIndex > 0) this.whyIndex = Math.min(this.whyIndex + 1, list.length - 1);
  }

  /** Recent decisions of the selected person. */
  get myDecisions(): Decision[] {
    return this.decisions[this.who] ?? [];
  }

  showDecision(index: number, option: string | null = null): void {
    this.whyIndex = Math.max(0, Math.min(index, this.myDecisions.length - 1));
    this.whyOption = option;
    this.changed();
  }

  // ------------------------------------------------------------ compare

  brainOf(c: BrainChoice): string {
    if (c === 'current') return this.me.brain.src;
    if (c === 'draft') return this.draft;
    return brainSource(c, this.prefs.locale);
  }

  brainLabel(c: BrainChoice): string {
    if (c === 'current') return `${this.text.t('lab.current')} (${this.text.preset(this.me.brain.preset)})`;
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
    const focus = life.people.findIndex((p) => p.id === this.who);
    Object.assign(c, { running: true, progress: null, result: null, error: '', who: this.who, labels: [this.brainLabel(c.a), this.brainLabel(c.b)] });
    this.changed();
    const people = life.people.map((p) => ({
      profile: p.profile, name: p.name, appearance: p.appearance, traits: { ...p.traits }, brainSrc: p.brain.src, preset: p.brain.preset,
    }));
    const run = runCompare(this.makeCompareWorker, {
      srcA: this.brainOf(c.a), srcB: this.brainOf(c.b), seed: c.seed, days, people, focus: Math.max(0, focus),
      ...(life.relation ? { relation: life.relation.kind } : {}),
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

  say(who: string, text: string, ms = BUBBLE_MS): void {
    this.bubbles[who] = { text, until: performance.now() + ms };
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
