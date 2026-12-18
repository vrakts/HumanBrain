// Dev helper: prints a life's activity timeline.
// npm run trace -- --seed 1 --days 2 [--profile woman] [--with woman --relation partner]
import { brainSource } from '../../src/brain/presets';
import { localBrain } from '../../src/brain/sandbox';
import { resolveSync } from '../../src/engine/driver';
import { applyCommand, begin, newLife, step, timeOf } from '../../src/engine/life';
import type { PersonSpec } from '../../src/engine/state';
import type { RelationKind } from '../../src/content';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1]! : d; };
const src = brainSource('normal', 'en');
const people: PersonSpec[] = [{ profile: arg('profile', 'man'), name: 'A', brainSrc: src, preset: 'normal' }];
const other = arg('with', '');
if (other) people.push({ profile: other, name: 'B', brainSrc: src, preset: 'normal' });
const s = newLife({ seed: Number(arg('seed', '1')), people, relation: arg('relation', 'partner') as RelationKind });
begin(s); resolveSync(s, localBrain, []);
const last: Record<string, string> = {};
const days = Number(arg('days', '2'));
const p2 = (n: number) => String(n).padStart(2, '0');
for (let i = 0; i < days * 1440; i++) {
  if (s.dilemma !== null) applyCommand(s, { type: 'answer', choice: -1 }, []);
  step(s, []); resolveSync(s, localBrain, []);
  for (const p of s.people) {
    const what = (p.path.length ? '~' : '') + p.act + (p.waiting ? '(waiting)' : '');
    if (what === last[p.id]) continue;
    last[p.id] = what;
    const t = timeOf(s.minute);
    const n = p.needs;
    const r = s.relation;
    const rel = r ? ` | close ${r.closeness.toFixed(0)} trust ${r.trust.toFixed(0)} tension ${r.tension.toFixed(0)}${r.grudge ? ' GRUDGE' : ''}` : '';
    console.log(`D${t.day} ${p2(t.hour)}:${p2(t.minute)} ${p.name} ${what.padEnd(12)} ${p.why.padEnd(13)} E${n.energy.toFixed(0)} F${n.food.toFixed(0)} B${n.bladder.toFixed(0)} H${n.hygiene.toFixed(0)} S${n.social.toFixed(0)} Fun${n.fun.toFixed(0)} C${n.calm.toFixed(0)} P${n.purpose.toFixed(0)} €${s.money.toFixed(0)} ${s.home.temp.toFixed(1)}°${s.home.mode === 'off' ? '' : s.home.mode}${rel}`);
  }
}
