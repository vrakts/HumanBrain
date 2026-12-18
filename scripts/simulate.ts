// npm run simulate [-- --lives 100 --days 30 --profile both --brain normal]
// Runs many lives with the same brain and prints averages, to balance the numbers.

import { PRESET_IDS, brainSource, type PresetId } from '../src/brain/presets';
import { localBrain } from '../src/brain/sandbox';
import { NEED_IDS } from '../src/content';
import { HIGH, LOW, simulate, type Report } from '../src/engine/stats';

const arg = (name: string, d: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1]! : d;
};
const lives = Number(arg('lives', '100'));
const days = Number(arg('days', '30'));
const brain = arg('brain', 'normal') as PresetId;
const which = arg('profile', 'both');
if (!PRESET_IDS.includes(brain)) throw new Error(`Unknown brain ${brain}. Try: ${PRESET_IDS.join(', ')}`);
const profiles = which === 'both' ? ['man', 'woman'] : [which];

const f1 = (v: number) => v.toFixed(1).padStart(5);
const pct = (v: number) => `${(v * 100).toFixed(0)}%`.padStart(4);

function print(profile: string, r: Report, ms: number) {
  console.log(`\n=== ${profile}: ${r.lives} lives x ${r.days} days, brain "${brain}" (${(ms / 1000).toFixed(1)} s)`);
  console.log(`Sleep ${r.sleepHours.toFixed(2)} h/day (goal 7-9)   Work ${r.workHoursWeekday.toFixed(2)} h/weekday (goal 6-8)`);
  console.log('\nHours per day');
  const rows = Object.entries(r.hoursPerDay).filter(([, h]) => h >= 0.005).sort((a, b) => b[1] - a[1]);
  for (const [id, h] of rows) console.log(`  ${id.padEnd(10)} ${f1(h)}  ${'#'.repeat(Math.round(h * 4))}`);
  console.log(`\nNeeds        avg  >${HIGH}  <${LOW}`);
  for (const n of NEED_IDS) {
    const x = r.needs[n];
    const flag = x.high > 0.5 || x.low > 0.5 ? '  <-- out of range most of the day' : '';
    console.log(`  ${n.padEnd(9)} ${f1(x.avg)}  ${pct(x.high)}  ${pct(x.low)}${flag}`);
  }
  const m = r.money;
  console.log(`\nMoney: end ${m.avgEnd.toFixed(0)} €, lowest ${m.avgMin.toFixed(0)} € on average; broke ${pct(m.brokeShare)} of the time; ${pct(m.livesEverBroke)} of lives went broke`);
  console.log(`Debt: ${pct(m.livesInDebt)} of lives ever owed money; ${m.avgEndDebt.toFixed(0)} € owed at the end on average`);
}

for (const profile of profiles) {
  const t = performance.now();
  const r = simulate({ lives, days, profile, brainSrc: brainSource(brain, 'en'), brain: localBrain });
  print(profile, r, performance.now() - t);
}
