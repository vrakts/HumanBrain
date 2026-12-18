import type { DilemmaDef, EventDef } from './types';

// Text for each id lives in src/i18n: dilemma.<id>.q and dilemma.<id>.<index>.
export const DILEMMAS: readonly DilemmaDef[] = [
  { id: 'overtime', choices: [
    { effect: { calm: -14, purpose: 10, energy: -10 }, money: 40, trait: 'discipline' },
    { effect: { calm: 10, fun: 6 }, money: 0, trait: 'stubborn' },
  ] },
  { id: 'moving', choices: [
    { effect: { energy: -28, social: 30, purpose: 15, hygiene: -20 }, money: 0, trait: 'sociable' },
    { effect: { social: -14, calm: -6, energy: 4 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'faucet', choices: [
    { effect: { purpose: 24, fun: 8, hygiene: -12, calm: -4 }, money: -6, trait: 'curious' },
    { effect: { calm: 8 }, money: -45, trait: 'discipline' },
    { effect: { calm: -10 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'gadget', choices: [
    { effect: { fun: 30, purpose: 4 }, money: -60, trait: 'curious' },
    { effect: { calm: 6, fun: -6 }, money: 0, trait: 'discipline' },
  ] },
  { id: 'mom', choices: [
    { effect: { food: 60, social: 26, calm: 8 }, money: 0, trait: 'sociable' },
    { effect: { social: 8, calm: -6 }, money: 0, trait: 'stubborn' },
  ] },
  { id: 'friend', choices: [
    { effect: { social: 30, purpose: 28, energy: -12 }, money: -10, trait: 'sociable' },
    { effect: { calm: -12, energy: 4 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'jobad', choices: [
    { effect: { purpose: 34, calm: -12 }, money: 0, trait: 'curious' },
    { effect: { calm: 8, purpose: -14 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'apology', choices: [
    { effect: { social: 24, calm: 18 }, money: 0, trait: 'discipline' },
    { effect: { social: 6, calm: -5, fun: 4 }, money: 0, trait: 'stubborn' },
  ] },

  // ---- Skills and self-improvement
  { id: 'course', choices: [
    { effect: { fun: 10, purpose: 8 }, money: -40, skills: { cooking: 12 }, trait: 'curious' },
    { effect: { fun: 2 }, money: 0, skills: { cooking: 3 }, trait: 'lazy' },
  ] },
  { id: 'gym', choices: [
    { effect: { purpose: 6 }, money: -30, skills: { fitness: 8 }, trait: 'discipline',
      later: { days: 7, chance: 0.6, good: { effect: { calm: 10 }, skills: { fitness: 6 } }, bad: { effect: { purpose: -10 } } } },
    { effect: { calm: 2 }, money: 0, skills: { fitness: 3 }, trait: 'stubborn' },
  ] },
  { id: 'bookClub', choices: [
    { effect: { purpose: 12, social: 10 }, money: 0, skills: { charm: 4 }, trait: 'curious' },
    { effect: { calm: 4 }, money: 0, trait: 'stubborn' },
  ] },
  { id: 'marathon', when: { skill: ['fitness', 40] }, choices: [
    { effect: { purpose: 6 }, money: -15, skills: { fitness: 4 }, trait: 'stubborn',
      later: { days: 14, chance: 0.75, good: { effect: { purpose: 30, fun: 10 }, skills: { fitness: 8 } }, bad: { effect: { energy: -20, purpose: -8 } } } },
    { effect: { social: 10 }, money: 0, trait: 'sociable' },
  ] },
  { id: 'plant', choices: [
    { effect: { purpose: 8 }, money: 0, trait: 'discipline',
      later: { days: 10, chance: 0.6, good: { effect: { purpose: 12, calm: 8 } }, bad: { effect: { fun: -5 } } } },
    { effect: { social: 4 }, money: 0, trait: 'lazy' },
  ] },
  // ---- Work and career
  { id: 'promoTalk', when: { employed: true, weekday: true, hours: [9, 17] }, choices: [
    { effect: { calm: -10 }, money: 0, perf: 10, trait: 'curious' },
    { effect: { calm: 5 }, money: 0, perf: -2, trait: 'lazy' },
  ] },
  { id: 'deadline', when: { employed: true, weekday: true }, choices: [
    { effect: { energy: -20, calm: -10 }, money: 0, perf: 12, trait: 'discipline', later: { days: 2, good: { effect: { purpose: 10 } } } },
    { effect: { calm: 5 }, money: 0, perf: -6, trait: 'stubborn' },
  ] },
  { id: 'mistake', when: { employed: true }, choices: [
    { effect: { calm: -6 }, money: 0, perf: -5, trait: 'discipline', later: { days: 3, good: { perf: 12, effect: { purpose: 8 } } } },
    { effect: { calm: -8 }, money: 0, perf: 2, trait: 'curious', later: { days: 5, chance: 0.7, good: { effect: { calm: 6 } }, bad: { perf: -15, effect: { calm: -15 } } } },
  ] },
  { id: 'raiseAsk', when: { employed: true, minPerf: 55 }, choices: [
    { effect: { calm: -6 }, money: 0, trait: 'curious', later: { days: 3, chance: 0.5, good: { money: 100, perf: 5, effect: { purpose: 10 } }, bad: { effect: { calm: -10 } } } },
    { effect: { calm: 3 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'jobOffer', when: { employed: true, skill: ['craft', 35] }, cooldownDays: 30, choices: [
    { effect: { energy: -10, purpose: 10 }, money: 0, promote: true, trait: 'curious', later: { days: 7, good: { effect: { calm: -10 } } } },
    { effect: { purpose: -5 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'sideGig', when: { skill: ['coding', 30] }, choices: [
    { effect: { energy: -15, purpose: 10 }, money: 150, skills: { coding: 6 }, trait: 'curious' },
    { effect: { calm: 4 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'quitDream', when: { employed: true, skill: ['coding', 55] }, cooldownDays: 60, choices: [
    { effect: { purpose: 40, calm: -10 }, money: 0, quit: true, trait: 'curious',
      later: { days: 14, chance: 0.45, good: { money: 600, effect: { purpose: 20 } }, bad: { effect: { calm: -20, purpose: -10 } } } },
    { effect: { purpose: -10 }, money: 0, trait: 'discipline' },
  ] },
  // ---- Money
  { id: 'loan', when: { maxMoney: 40 }, choices: [
    { effect: { calm: 10 }, money: 300, trait: 'lazy', later: { days: 10, good: { money: -390, effect: { calm: -10 } } } },
    { effect: { social: -5, calm: -5 }, money: 100, trait: 'sociable', later: { days: 14, good: { money: -100 } } },
    { effect: { calm: -5 }, money: 0, trait: 'discipline' },
  ] },
  { id: 'invest', when: { minMoney: 300 }, choices: [
    { effect: { fun: 6 }, money: -200, trait: 'curious', later: { days: 14, chance: 0.35, good: { money: 450, effect: { purpose: 10 } }, bad: { effect: { calm: -15, purpose: -5 } } } },
    { effect: { calm: 3 }, money: 0, trait: 'discipline' },
  ] },
  { id: 'phoneBroken', choices: [
    { effect: { calm: 4 }, money: -60, trait: 'discipline' },
    { effect: { fun: -10 }, money: 0, trait: 'stubborn', later: { days: 7, chance: 0.6, good: {}, bad: { money: -120, effect: { calm: -12 } } } },
  ] },
  { id: 'taxForm', choices: [
    { effect: { calm: -10, purpose: 8 }, money: 0, trait: 'discipline' },
    { effect: { calm: 5 }, money: 0, trait: 'lazy', later: { days: 5, good: { money: -50, effect: { calm: -10 } } } },
  ] },
  { id: 'insurance', choices: [
    { effect: {}, money: -40, trait: 'lazy', later: { days: 10, chance: 0.75, good: {}, bad: { money: -150, effect: { calm: -15 } } } },
    { effect: { calm: 6 }, money: -90, trait: 'discipline' },
  ] },
  // ---- People
  { id: 'neighbourParty', when: { hours: [18, 23] }, choices: [
    { effect: { social: 30, fun: 20, energy: -15 }, money: 0, skills: { charm: 5 }, trait: 'sociable' },
    { effect: { calm: 5 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'oldFriend', choices: [
    { effect: { social: 35, fun: 15, energy: -10 }, money: -20, skills: { charm: 2 }, trait: 'sociable' },
    { effect: { social: -10 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'volunteer', when: { weekend: true }, choices: [
    { effect: { purpose: 25, energy: -15, social: 12 }, money: 0, skills: { charm: 4, fitness: 2 }, trait: 'sociable' },
    { effect: { energy: 10 }, money: 0, trait: 'lazy' },
  ] },
  { id: 'doctor', choices: [
    { effect: { calm: 10 }, money: -20, trait: 'discipline', later: { days: 3, good: { effect: { energy: 10 } } } },
    { effect: { calm: 2 }, money: 0, trait: 'stubborn', later: { days: 7, chance: 0.4, good: {}, bad: { effect: { energy: -20, calm: -10 } } } },
  ] },
  { id: 'adoptCat', when: { minMoney: 100 }, cooldownDays: 60, choices: [
    { effect: { calm: 15, fun: 15 }, money: -60, trait: 'sociable', later: { days: 7, good: { effect: { fun: 10, hygiene: -10 } } } },
    { effect: { calm: 2 }, money: 0, trait: 'discipline' },
  ] },
  // ---- Living together
  { id: 'birthday', when: { relation: 'any' }, cooldownDays: 30, choices: [
    { effect: { purpose: 8 }, money: -30, relation: { closeness: 8 }, trait: 'sociable', later: { days: 1, good: { effect: { social: 20 }, relation: { trust: 4 } } } },
    { effect: {}, money: -15, relation: { closeness: 2 }, trait: 'lazy' },
    { effect: {}, money: 0, trait: 'stubborn', later: { days: 1, good: { relation: { tension: 15, closeness: -6 } } } },
  ] },
  { id: 'dishes', when: { relation: 'any' }, choices: [
    { effect: { calm: -4, purpose: 6 }, money: 0, tidy: 40, trait: 'discipline' },
    { effect: { fun: 5 }, money: 0, relation: { tension: 8 }, trait: 'stubborn' },
    { effect: { social: 6 }, money: 0, relation: { trust: 4 }, trait: 'sociable', later: { days: 7, good: { relation: { tension: -8 }, effect: { calm: 5 } } } },
  ] },
  { id: 'roughDay', when: { relation: 'any', hours: [17, 22] }, choices: [
    { effect: { energy: -8 }, money: -6, skills: { cooking: 3 }, relation: { closeness: 6, trust: 3 }, trait: 'sociable' },
    { effect: {}, money: -18, relation: { closeness: 2 }, trait: 'lazy' },
  ] },
  // ---- Thinkoula
  { id: 'aiLimit', when: { aiLimited: true }, cooldownDays: 5, choices: [
    { effect: { purpose: 4 }, money: 0, aiPlus: true, trait: 'curious' },
    { effect: { calm: 4, purpose: 4 }, money: 0, trait: 'stubborn' },
    { effect: { social: 15 }, money: 0, skills: { charm: 2 }, trait: 'sociable' },
  ] },
  { id: 'aiPlantName', when: { aiHeavy: 6 }, cooldownDays: 7, choices: [
    { effect: { calm: 3 }, money: 0, trait: 'lazy', later: { days: 3, chance: 0.5, good: { effect: { fun: 8 } }, bad: { effect: { purpose: -8 } } } },
    { effect: { purpose: 8, fun: 4 }, money: 0, trait: 'curious' },
  ] },
];

export const EVENTS: readonly EventDef[] = [
  { id: 'found50', effect: { fun: 12, calm: 6 }, money: 50 },
  { id: 'offline', effect: { fun: -35, calm: -15 }, money: 0 },
  { id: 'drill', effect: { calm: -35, energy: -8 }, money: 0 },
  { id: 'pizza', effect: { food: 45, social: 40, fun: 20 }, money: 0 },
  { id: 'car', effect: { calm: -28 }, money: -120 },
  { id: 'success', effect: { purpose: 45, fun: 15 }, money: 0 },
  // Body events: only happen through rhythms, not offered as a button.
  { id: 'cramps', effect: { calm: -18, energy: -10, fun: -8 }, money: 0, hidden: true },
];
