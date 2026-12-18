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
