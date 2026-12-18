import type { RhythmDef } from './types';

// Body rhythms. The engine knows nothing about what they mean: a profile
// lists the rhythms it has, and each phase changes decay, traits or wants.
// Text: rhythm.<id>.<phase> in src/i18n.
export const RHYTHMS: readonly RhythmDef[] = [
  {
    id: 'cycle',
    minDays: 26,
    maxDays: 32,
    phases: [
      {
        id: 'period', fromDay: 1, toDay: 5,
        decay: { energy: 1.25, calm: 1.2 },
        wants: { heatpad: 30, nap: 8 },
        events: [{ ev: 'cramps', perDay: 0.5 }],
      },
      { id: 'follicular', fromDay: 6, toDay: 13, decay: { energy: 0.9, fun: 0.9 } },
      { id: 'ovulation', fromDay: 14, toDay: 16, decay: { social: 1.2 }, traits: { sociable: 0.1 } },
      { id: 'luteal', fromDay: 17, toDay: -6 },
      {
        id: 'pms', fromDay: -5, toDay: -1,
        decay: { calm: 1.3, food: 1.15 },
        wants: { snack: 12, heatpad: 10 },
      },
    ],
  },
];
