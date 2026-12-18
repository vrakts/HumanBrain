// Turns engine data (messages, reasons, results) into words in the chosen language.

import { CAREER, DILEMMAS, profileById } from '../content';
import { NOT_NUMBER, NO_SCORE } from '../brain/sandbox';
import { TIMEOUT } from '../brain/workerBrain';
import type { Gender } from '../content/types';
import { hasText, translate, type Locale, type Params, type TextKey } from '../i18n';
import { timeOf } from '../engine/life';
import type { LifeState, LogEntry, Msg, OrderResult, Person, Reason, Say } from '../engine/state';

export class Text {
  constructor(
    readonly locale: Locale,
    readonly gender: Gender,
    private life: LifeState | null = null,
  ) {}

  /** Words about a person (their grammatical gender). */
  static for(locale: Locale, life: LifeState, p: Person = life.people[0]!): Text {
    return new Text(locale, p.gender, life);
  }

  /** The same words, about someone else. */
  about(p: Person): Text {
    return new Text(this.locale, p.gender, this.life);
  }

  t(key: TextKey, params?: Params): string {
    return translate(this.locale, key, params, this.gender);
  }

  /** For keys built from content ids. */
  k(key: string, params?: Params): string {
    return hasText(key) ? this.t(key, params) : key;
  }

  /** A person's name, or their profile's default name. */
  name(p: Pick<Person, 'name' | 'profile'>): string {
    return p.name || translate(this.locale, profileById(p.profile).nameKey as TextKey);
  }

  /** Name of a person in this life by id ("?" if they moved out). */
  nameOf(id: string): string {
    const p = this.life?.people.find((x) => x.id === id);
    return p ? this.name(p) : '?';
  }

  act(id: string): string {
    return this.k(`act.${id}.name`);
  }

  reason(r: Reason): string {
    return this.k(`reason.${r}`);
  }

  preset(p: string | null): string {
    return this.k(`preset.${p ?? 'custom'}`);
  }

  dilemma(i: number): { q: string; choices: string[] } {
    const d = DILEMMAS[i]!;
    return { q: this.k(`dil.${d.id}.q`), choices: d.choices.map((_, k) => this.k(`dil.${d.id}.${k}`)) };
  }

  money(v: number): string {
    return String(Math.round(v));
  }

  clock(minute: number): string {
    const t = timeOf(minute);
    const p2 = (n: number) => String(n).padStart(2, '0');
    return `${p2(t.hour)}:${p2(t.minute)}`;
  }

  /** "Monday 07:30, €120" */
  header(life: LifeState = this.life!): string {
    const t = timeOf(life.minute);
    const clock = this.t('app.clock', { day: this.k(`day.${(t.day - 1) % 7}`), time: this.clock(life.minute), money: this.money(life.money) });
    return life.debt >= 0.5 ? `${clock} (${this.t('app.debt', { debt: this.money(life.debt) })})` : clock;
  }

  /** "D1, 07:30" */
  stamp(minute: number): string {
    return `${this.t('day.short', { d: timeOf(minute).day })}, ${this.clock(minute)}`;
  }

  /** A journal line; with two people, who it is about comes first. */
  entry(l: LogEntry): string {
    const p = l.who ? this.life?.people.find((x) => x.id === l.who) : undefined;
    const t = p ? this.about(p) : this;
    const text = t.msg(l.msg);
    return p ? `${this.name(p)}: ${text}` : text;
  }

  msg(m: Msg): string {
    switch (m.k) {
      case 'joined': return this.t('log.joined', { act: this.act(m.act), by: this.nameOf(m.by) });
      case 'declined': return this.t('log.declined', { act: this.act(m.act) });
      case 'gaveUp': return this.t('log.gaveUp', { act: this.act(m.act) });
      case 'fight': return this.t('log.fight', { topic: this.k(`topic.${m.topic}`) });
      case 'apology': return this.t(m.accepted ? 'log.apologyOk' : 'log.apologyNo');
      case 'agreement': return this.t(m.accepted ? 'log.agreementOk' : 'log.agreementNo', { deal: this.k(`deal.${m.id}.name`) });
      case 'agreementOff': return this.t('log.agreementOff', { deal: this.k(`deal.${m.id}.name`) });
      case 'breach': return this.t('log.breach', { deal: this.k(`deal.${m.id}.name`) });
      case 'climate': return this.t('log.climate', { target: m.target.toFixed(1), mode: this.k(`climate.${m.mode}`) });
      case 'moveIn': return this.t('log.moveIn', { name: m.name || this.t('household.someone'), rel: this.k(`rel.${m.relation}`) });
      case 'moveOut': return this.t('log.moveOut', { name: m.name || this.t('household.someone') });
      case 'promoted': return this.t('log.promoted', { title: this.title(m.level) });
      case 'warned': return this.t('log.warned');
      case 'fired': return this.t('log.fired');
      case 'quit': return this.t('log.quit');
      case 'hired': return this.t('log.hired', { title: this.title(m.level) });
      case 'noJob': return this.t('log.noJob');
      case 'goalDone': return this.t('log.goalDone', { goal: this.k(`goal.${m.goal}`) });
      case 'goalSet': return m.goal ? this.t('log.goalSet', { goal: this.k(`goal.${m.goal}`) }) : this.t('log.goalNone');
      case 'later': return this.later(m.dil, m.choice, m.good);
      case 'letter': return this.t('log.letter', { debt: m.debt });
      case 'bailiff': return this.t('log.bailiff', { item: this.k(`item.${m.item}`) });
      case 'rebuy': return this.t('log.rebuy', { item: this.k(`item.${m.item}`) });
      case 'skillUp': return this.t('log.skillUp', { skill: this.k(`skill.${m.skill}`), step: m.step });
      case 'freelance': return '';
      case 'aiAdvice': return this.t('log.aiAdvice');
      case 'aiWrong': return this.t('log.aiWrong');
      case 'aiLimit': return this.t('log.aiLimit');
      case 'aiPlus': return this.t('log.aiPlus');
      case 'aiHeavy': return this.t('log.aiHeavy');
      case 'bought': return this.t('log.bought', { item: this.k(`item.${m.item}`) });
      case 'start': return this.t('log.start', { act: this.act(m.act), why: this.reason(m.why) });
      case 'rent': return this.t('log.rent', { amount: m.amount });
      case 'rentShort': return this.t('log.rentShort', { amount: m.amount });
      case 'accident': return this.t('log.accident');
      case 'refused': return this.t('log.refused', { act: this.act(m.act) });
      case 'dilemma': {
        const i = DILEMMAS.findIndex((d) => d.id === m.dil);
        const d = this.dilemma(i);
        return this.t('log.dilemma', { q: d.q, who: this.t(m.self ? 'log.self' : 'log.you'), choice: d.choices[m.choice] ?? '' });
      }
      case 'event': return this.t('log.event', { ev: this.k(`ev.${m.ev}`) });
      case 'brain': return this.t('log.brain', { preset: this.preset(m.preset) });
      case 'brainReverted': return this.t('log.brainReverted');
      case 'raw': return m.text;
    }
  }

  say(s: Say): string {
    switch (s.k) {
      case 'act': return this.k(`act.${s.act}.say`);
      case 'accident': return this.t('say.accident');
      case 'choice': {
        const i = DILEMMAS.findIndex((d) => d.id === s.dil);
        return this.dilemma(i).choices[s.choice] ?? '';
      }
      case 'event': return hasText(`say.${s.ev}`) ? this.k(`say.${s.ev}`) : this.t('say.event', { ev: this.k(`ev.${s.ev}`) });
      case 'refuse': return this.t('say.refuse');
      case 'brain': return this.t('say.brain');
      case 'decline': return this.t('say.decline');
      case 'fight': return this.t('say.fight');
      case 'waiting': return this.t('say.waiting');
      case 'goal': return this.t('say.goal');
      case 'later': return this.later(s.dil, s.choice, s.good);
    }
  }

  order(r: OrderResult): string {
    switch (r.k) {
      case 'ok': return this.t('order.ok', { act: this.act(r.act) });
      case 'refused': return this.t('order.refused', { prefers: this.act(r.prefers), why: this.reason(r.why) });
      case 'noMoney': return this.t('order.noMoney');
      case 'wrongTime': return this.t('order.wrongTime');
      case 'already': return this.t('order.already');
      case 'impossible': return this.t('order.impossible');
    }
  }

  brainError(message: string): string {
    if (message === TIMEOUT) return this.t('code.timeout');
    if (message === NO_SCORE) return this.t('code.noScore');
    if (message.startsWith(NOT_NUMBER)) return this.t('code.notNumber', { act: this.act(message.split(':')[1] ?? '?') });
    return message;
  }

  /** Job title for a career level. */
  title(level: number): string {
    return this.k(`career.${CAREER[level]?.id ?? 'junior'}`);
  }

  /** What a dilemma choice led to, days later. */
  later(dil: string, choice: number, good: boolean): string {
    const key = `dil.${dil}.${choice}.${good ? 'later' : 'bad'}`;
    return hasText(key) ? this.k(key) : '';
  }

  part(key: string): string {
    return this.k(`part.${key}`);
  }
}
