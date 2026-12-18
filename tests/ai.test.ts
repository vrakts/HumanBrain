// Thinkoula, the AI helper inside the game.
import { describe, expect, it } from 'vitest';
import { AI, DEVICES, DILEMMAS, actionById } from '../src/content';
import { localBrain } from '../src/brain/sandbox';
import { resolveSync } from '../src/engine/driver';
import { aiLimit, suggestChoice } from '../src/engine/ai';
import { conditionHolds } from '../src/engine/dilemmas';
import { applyCommand, buildRequest, enginePart, rank, spotFor, step, temperature } from '../src/engine/life';
import type { LifeState } from '../src/engine/state';
import { at, makeLife } from './helpers';

const me = (s: LifeState) => s.people[0]!;

/** Finishes one question to Thinkoula right now. */
function askOnce(s: LifeState) {
  const p = me(s);
  p.act = 'askAI'; p.path = []; p.left = 1; p.pending = null;
  s.nextDilemma = Infinity;
  step(s, []);
  resolveSync(s, localBrain, []);
}

describe('Thinkoula', () => {
  it('needs a device: the home computer at the desk, a phone anywhere', () => {
    const s = makeLife(1);
    const p = me(s);
    const ask = actionById('askAI');
    s.items = [];
    expect(enginePart(s, p, ask).rules).toBeLessThan(0);
    s.items = ['pc'];
    expect(enginePart(s, p, ask).rules).toBeUndefined();
    expect(spotFor(s, p, ask)).toMatchObject({ x: ask.x, floor: ask.floor });
    s.items = ['pc', 'phone'];
    expect(spotFor(s, p, ask)).toMatchObject({ x: p.pos.x, floor: p.pos.floor });
  });

  it('is free up to a daily limit, then needs Plus', () => {
    const s = makeLife(1);
    const p = me(s);
    s.minute = at(1, 12);
    for (let i = 0; i < AI.freePerDay; i++) askOnce(s);
    expect(p.ai.used).toBe(AI.freePerDay);
    expect(enginePart(s, p, actionById('askAI')).rules).toBeLessThan(0);
    expect(p.ai.limitHits).toBeGreaterThan(0);
    expect(conditionHolds(s, p, DILEMMAS.find((d) => d.id === 'aiLimit')!.when)).toBe(true);
    // Plus: more questions, and it costs money.
    s.money = 100;
    p.act = 'aiPlus'; p.path = []; p.left = 1; p.pending = null;
    const left = actionById('aiPlus');
    step(s, []);
    expect(s.money).toBeLessThan(100);
    expect(aiLimit(s, p)).toBe(AI.plusPerDay);
    expect(enginePart(s, p, left).rules).toBeLessThan(0); // already subscribed
    expect(enginePart(s, p, actionById('askAI')).rules).toBeUndefined();
    // It runs out.
    s.minute = p.ai.plusUntil + 1;
    expect(aiLimit(s, p)).toBe(AI.freePerDay);
  });

  it('questions reset at midnight, and a phone has a monthly fee', () => {
    const s = makeLife(1);
    const p = me(s);
    askOnce(s);
    s.items.push('phone');
    s.money = 100;
    s.minute = at(1, 23, 59);
    p.act = 'sleep'; p.path = []; p.left = 999;
    step(s, []);
    expect(p.ai.used).toBe(0);
    // Rent and the phone plan, a day at a time.
    expect(s.money).toBeCloseTo(100 - 32 - DEVICES.phone.monthlyFee / 30, 6);
  });

  it('advice makes choices calmer and points at what is missing most', () => {
    const s = makeLife(1);
    const p = me(s);
    const T = temperature(p);
    p.ai.advice = 60;
    expect(temperature(p)).toBeCloseTo(T * AI.focus, 9);
    p.needs.food = 10;
    const opts = rank(s, p, localBrain.score(p.brain.src, buildRequest(s, p, 1)));
    expect(opts.find((o) => o.id === 'cook')!.parts.advice).toBeGreaterThan(opts.find((o) => o.id === 'tv')!.parts.advice ?? 0);
  });

  it('advised, a dilemma is answered the way Thinkoula suggests', () => {
    const s = makeLife(1);
    const p = me(s);
    const i = DILEMMAS.findIndex((d) => d.id === 'taxForm');
    p.ai.advice = 60;
    const pick = suggestChoice(p, i);
    s.dilemma = { who: p.id, index: i };
    applyCommand(s, { type: 'answer', choice: -1 }, []);
    expect(s.log.find((l) => l.msg.k === 'dilemma')!.msg).toMatchObject({ dil: 'taxForm', choice: pick });
    expect(pick).toBe(0); // filing on time beats the late fee
  });

  it('a device cannot be bought twice', () => {
    const s = makeLife(1);
    s.minute = at(1, 12);
    s.money = 2000;
    expect(enginePart(s, me(s), actionById('buyPhone')).rules).toBeUndefined();
    s.items.push('phone');
    expect(enginePart(s, me(s), actionById('buyPhone')).rules).toBeLessThan(0);
  });
});
