import type { ActionDef } from './types';

type ActionInput = Omit<ActionDef, 'rate' | 'cost' | 'pay' | 'effort' | 'pose'> &
  Partial<Pick<ActionDef, 'rate' | 'cost' | 'pay' | 'effort' | 'pose'>>;

const action = (a: ActionInput): ActionDef => ({ rate: 1, cost: 0, pay: 0, effort: 0, pose: 'stand', ...a });

// Numbers taken from prototype.html. Balancing happens in phase 2.
export const ACTIONS: readonly ActionDef[] = [
  action({ id: 'sleep', group: 'sleep', x: 66, floor: 0, minutes: 60, gives: { energy: 90, calm: 20 }, night: true, rate: 0.14, pose: 'lie', noBoredom: true }),
  action({ id: 'nap', group: 'rest', x: 272, floor: 1, minutes: 40, gives: { energy: 28, calm: 8 }, pose: 'sofa' }),
  action({ id: 'toilet', group: 'care', resource: 'bathroom', x: 270, floor: 0, minutes: 8, gives: { bladder: 100 }, pose: 'sit', noBoredom: true }),
  action({ id: 'shower', group: 'care', resource: 'bathroom', x: 362, floor: 0, minutes: 20, gives: { hygiene: 85, calm: 10 } }),
  action({ id: 'coffee', group: 'food', x: 148, floor: 1, minutes: 20, gives: { energy: 20, calm: 8, fun: 6, bladder: -14 }, cost: 1, morning: true }),
  action({ id: 'cook', group: 'food', resource: 'stove', mess: 12, x: 74, floor: 1, minutes: 45, gives: { food: 75, fun: 6, purpose: 5, hygiene: -5 }, cost: 5, meal: true, effort: 8, eats: true, anim: 'busy' }),
  action({ id: 'snack', group: 'food', mess: 3, x: 48, floor: 1, minutes: 8, gives: { food: 24, fun: 3 }, cost: 2, eats: true }),
  action({ id: 'tv', group: 'fun', noisy: true, needsItem: 'tv', x: 272, floor: 1, minutes: 60, gives: { fun: 34, calm: 14 }, pose: 'sofa' }),
  action({ id: 'game', group: 'fun', noisy: true, resource: 'pc', needsItem: 'pc', x: 352, floor: 1, minutes: 60, gives: { fun: 42, social: 6, energy: -4 }, screen: '#ffc933', anim: 'busy' }),
  action({ id: 'code', group: 'growth', resource: 'pc', needsItem: 'pc', x: 352, floor: 1, minutes: 75, gives: { purpose: 36, fun: 18, energy: -7 }, effort: 6, screen: '#3dd68c', anim: 'busy' }),
  action({ id: 'call', group: 'fun', x: 238, floor: 1, minutes: 20, gives: { social: 36, calm: 6 }, from: 9, to: 23 }),
  action({ id: 'work', group: 'work', employed: true, career: true, x: 92, floor: 2, minutes: 60, gives: { purpose: 4, social: 4, calm: -5, fun: -3, energy: -2 }, duty: true, pay: 16, noBoredom: true, anim: 'busy' }),
  action({ id: 'tavern', group: 'fun', x: 250, floor: 2, minutes: 110, gives: { food: 65, social: 50, fun: 30, calm: 12, energy: -8 }, cost: 22, from: 13, to: 24, effort: 8, eats: true }),
  action({ id: 'run', group: 'growth', x: 338, floor: 2, minutes: 40, gives: { calm: 34, purpose: 14, fun: 6, energy: -14, hygiene: -28 }, from: 6, to: 22, effort: 22, anim: 'walk' }),
  action({ id: 'walk', group: 'fun', x: 324, floor: 2, minutes: 40, gives: { calm: 24, fun: 14, social: 8, energy: -4 }, from: 7, to: 23, effort: 8 }),
  action({ id: 'heatpad', group: 'rest', x: 300, floor: 1, minutes: 30, gives: { calm: 22, energy: 6 }, pose: 'sofa', cost: 0.5 }),
  // Comfort
  action({ id: 'thermostat', group: 'care', x: 236, floor: 1, minutes: 3, gives: {}, warms: true, cools: true, effect: { climate: 'mine' } }),
  action({ id: 'blanket', group: 'rest', x: 290, floor: 1, minutes: 10, gives: { calm: 4 }, pose: 'sofa', warms: true, effect: { warmth: 180 } }),
  action({ id: 'window', group: 'care', x: 132, floor: 0, minutes: 3, gives: {}, cools: true, effect: { window: 45 } }),
  // Together (the other person is invited)
  action({ id: 'dinner', group: 'food', x: 150, floor: 1, minutes: 60, gives: { food: 70, social: 16, fun: 10 }, cost: 8, from: 18, to: 23, meal: true, eats: true, joint: true, mess: 10, relation: { closeness: 1.5, tension: -3 } }),
  action({ id: 'movie', group: 'fun', needsItem: 'tv', x: 262, floor: 1, minutes: 100, gives: { fun: 40, social: 12, calm: 14 }, pose: 'sofa', from: 19, to: 24, joint: true, noisy: true, relation: { closeness: 1, tension: -2 } }),
  action({ id: 'talk', group: 'fun', x: 238, floor: 1, minutes: 30, gives: { social: 18, calm: 8, purpose: 6 }, from: 8, to: 24, joint: true, relation: { trust: 0.8, tension: -5, closeness: 0.5 } }),
  action({ id: 'cuddle', group: 'rest', x: 262, floor: 1, minutes: 20, gives: { calm: 18, social: 12 }, pose: 'sofa', joint: true, partnerOnly: true, relation: { closeness: 2, tension: -2 } }),
  action({ id: 'apologize', group: 'fun', x: 238, floor: 1, minutes: 10, gives: { calm: 10, social: 10 }, joint: true, afterFight: true, noBoredom: true, relation: { trust: 6, tension: -15, closeness: 4 } }),
  // Career and money troubles
  action({ id: 'jobhunt', group: 'work', x: 150, floor: 1, minutes: 60, gives: { purpose: 6, calm: -6 }, effort: 10, employed: false, from: 8, to: 20, effect: { jobhunt: true }, anim: 'busy' }),
  action({ id: 'rebuy', group: 'care', x: 236, floor: 2, minutes: 40, gives: { fun: 10 }, cost: 150, from: 9, to: 21, effect: { rebuy: true } }),
  // Thinkoula, the AI helper, and the devices to reach it
  action({ id: 'askAI', group: 'growth', x: 352, floor: 1, minutes: 10, gives: { calm: 5, purpose: 3 }, needsAnyItem: ['phone', 'laptop', 'pc'], portable: true, asksAI: true, noBoredom: true, effect: { askAI: true } }),
  action({ id: 'aiPlus', group: 'growth', x: 352, floor: 1, minutes: 5, gives: { purpose: 2 }, cost: 20, needsAnyItem: ['phone', 'laptop', 'pc'], portable: true, effect: { aiPlus: true } }),
  action({ id: 'buyPhone', group: 'fun', x: 236, floor: 2, minutes: 40, gives: { fun: 6 }, cost: 300, from: 9, to: 21, effect: { buy: 'phone' } }),
  action({ id: 'buyLaptop', group: 'fun', x: 236, floor: 2, minutes: 50, gives: { fun: 6, purpose: 2 }, cost: 650, from: 9, to: 21, effect: { buy: 'laptop' } }),
  // Housework: someone has to.
  action({ id: 'clean', group: 'care', x: 120, floor: 1, minutes: 30, gives: { purpose: 8, fun: -4, hygiene: -4 }, effort: 12, cleans: true, effect: { clean: 45 }, anim: 'busy' }),
  action({ id: 'stare', group: 'rest', x: 66, floor: 0, minutes: 20, gives: { calm: 12 }, pose: 'lie' }),
];
