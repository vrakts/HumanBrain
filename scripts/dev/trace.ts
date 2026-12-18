// Dev helper: prints one life's activity timeline (npm run trace -- --seed 1 --days 2).
import { brainSource } from '../../src/brain/presets';
import { localBrain } from '../../src/brain/sandbox';
import { resolveSync } from '../../src/engine/driver';
import { applyCommand, begin, newLife, step, timeOf } from '../../src/engine/life';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1]! : d; };
const s = newLife({ seed: Number(arg('seed', '1')), profile: arg('profile', 'man'), brainSrc: brainSource('normal', 'en'), preset: 'normal' });
begin(s); resolveSync(s, localBrain, []);
let last = '';
const days = Number(arg('days', '2'));
const p2 = (n: number) => String(n).padStart(2, '0');
for (let i = 0; i < days * 1440; i++) {
  if (s.dilemma !== null) applyCommand(s, { type: 'answer', choice: -1 }, []);
  step(s, []); resolveSync(s, localBrain, []);
  const what = (s.path.length ? '~' : '') + s.act;
  if (what !== last) {
    const t = timeOf(s.minute);
    const n = s.needs;
    console.log(`D${t.day} ${p2(t.hour)}:${p2(t.minute)} ${what.padEnd(9)} ${s.why.padEnd(14)} E${n.energy.toFixed(0)} F${n.food.toFixed(0)} B${n.bladder.toFixed(0)} H${n.hygiene.toFixed(0)} S${n.social.toFixed(0)} Fun${n.fun.toFixed(0)} C${n.calm.toFixed(0)} P${n.purpose.toFixed(0)} €${s.money.toFixed(0)}`);
    last = what;
  }
}
