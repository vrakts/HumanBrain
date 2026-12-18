import { NEED_IDS } from '../../content';
import { PRESET_IDS } from '../../brain/presets';
import { wellbeing } from '../../engine/life';
import { SLOT_MINUTES, type LifeStats } from '../../engine/stats';
import { randomSeed } from '../../storage/seed';
import { ACTION_GROUPS, groupOf } from '../factors';
import type { BrainChoice } from '../game';
import { useGame } from '../hooks';
import type { Text } from '../text';

const DAYS = 7;
const CHOICES: BrainChoice[] = ['current', 'draft', ...PRESET_IDS];

const avgNeeds = (s: LifeStats) => {
  const mins = s.days * 1440;
  return Object.fromEntries(NEED_IDS.map((n) => [n, s.needs[n].sum / mins])) as Record<(typeof NEED_IDS)[number], number>;
};

function hoursByGroup(s: LifeStats): Record<string, number> {
  const h: Record<string, number> = {};
  for (const [act, m] of Object.entries(s.minutes)) {
    const g = groupOf(act);
    h[g] = (h[g] ?? 0) + m / 60 / s.days;
  }
  return h;
}

export function LabPanel() {
  const g = useGame();
  const tx = g.text;
  const c = g.compare;
  const pick = (which: 'a' | 'b') => (
    <label>
      {tx.t(which === 'a' ? 'lab.a' : 'lab.b')}
      <select class="text" value={c[which]} disabled={c.running}
        onChange={(e) => g.setCompare({ [which]: (e.target as HTMLSelectElement).value as BrainChoice })}>
        {CHOICES.map((k) => <option value={k}>{g.brainLabel(k)}</option>)}
      </select>
    </label>
  );
  return (
    <>
      <h2>{tx.t('lab.title')}</h2>
      <p class="note">{tx.t('lab.note')}{g.life.people.length > 1 ? ` ${tx.t('lab.whose', { name: tx.name(g.me) })}` : ''}</p>
      <div class="lab-pick">{pick('a')}{pick('b')}</div>
      <div class="acts" style={{ alignItems: 'center' }}>
        <span class="note">{tx.t('lab.seed', { seed: c.seed })}</span>
        <button disabled={c.running} onClick={() => g.setCompare({ seed: randomSeed() })}>{tx.t('lab.newSeed')}</button>
      </div>
      {c.running
        ? <button onClick={() => g.stopCompare()}>{tx.t('lab.stop')}</button>
        : <button class="go" onClick={() => void g.runCompare(DAYS)}>{tx.t('lab.run')}</button>}
      <p class="msg" role="status">
        {c.progress ? tx.t('lab.progress', { brain: c.labels[c.progress.which === 'a' ? 0 : 1], day: c.progress.day, days: DAYS }) : c.error}
      </p>
      {c.result && !c.running && <Results a={c.result.a} b={c.result.b} labels={c.labels} tx={tx} />}
    </>
  );
}

function Results({ a, b, labels, tx }: { a: LifeStats; b: LifeStats; labels: [string, string]; tx: Text }) {
  const na = avgNeeds(a), nb = avgNeeds(b);
  const low = (n: typeof na) => NEED_IDS.reduce((x, k) => (n[k] < n[x] ? k : x), NEED_IDS[0]);
  const workH = (s: LifeStats) => (s.weekdays ? s.weekdayWork / 60 / s.weekdays : 0);
  const rows: [string, string, string][] = [
    [tx.t('lab.sleep'), ((a.minutes.sleep ?? 0) / 60 / a.days).toFixed(1), ((b.minutes.sleep ?? 0) / 60 / b.days).toFixed(1)],
    [tx.t('lab.work'), workH(a).toFixed(1), workH(b).toFixed(1)],
    [tx.t('lab.money'), `${Math.round(a.money.end)} €`, `${Math.round(b.money.end)} €`],
    [tx.t('lab.debt'), `${Math.round(a.money.endDebt)} €`, `${Math.round(b.money.endDebt)} €`],
    [tx.t('lab.wellbeing'), Math.round(wellbeing(na)).toString(), Math.round(wellbeing(nb)).toString()],
    [tx.t('lab.lowest'), `${tx.k(`need.${low(na)}`)} ${Math.round(na[low(na)])}`, `${tx.k(`need.${low(nb)}`)} ${Math.round(nb[low(nb)])}`],
  ];
  if (a.relation && b.relation) {
    rows.push(
      [tx.t('meter.closeness'), String(Math.round(a.relation.closeness)), String(Math.round(b.relation.closeness))],
      [tx.t('meter.tension'), String(Math.round(a.relation.tension)), String(Math.round(b.relation.tension))],
      [tx.t('lab.fights'), String(a.relation.fights), String(b.relation.fights)],
      [tx.t('lab.together'), (a.jointMinutes / 60 / a.days).toFixed(1), (b.jointMinutes / 60 / b.days).toFixed(1)],
    );
  }
  const ha = hoursByGroup(a), hb = hoursByGroup(b);
  const max = Math.max(1, ...Object.values(ha), ...Object.values(hb));
  return (
    <>
      <h2>{tx.t('lab.summary')}</h2>
      <table class="why-table lab-table">
        <thead><tr><th scope="col">{tx.t('lab.metric')}</th><th scope="col">A · {labels[0]}</th><th scope="col">B · {labels[1]}</th></tr></thead>
        <tbody>{rows.map(([m, x, y]) => <tr><th scope="row">{m}</th><td>{x}</td><td>{y}</td></tr>)}</tbody>
      </table>

      <h2>{tx.t('lab.hours')}</h2>
      <div class="hours">
        {ACTION_GROUPS.map((gr) => (
          <div class={`hrow g-${gr}`}>
            <span class="hname"><i class="sw" />{tx.k(`group.${gr}`)}</span>
            {([['A', ha[gr] ?? 0], ['B', hb[gr] ?? 0]] as const).map(([k, v]) => (
              <span class="hbar"><b>{k}</b><span class="htrack"><i style={{ width: `${(v / max) * 100}%` }} /></span><span class="hval">{v.toFixed(1)}</span></span>
            ))}
          </div>
        ))}
      </div>

      <h2>{tx.t('lab.days')}</h2>
      <div class="days">
        {a.timeline!.map((_, d) => (
          <div class="day">
            <span class="note">{tx.k(`day.${Math.floor(a.startMinute / 1440 + d) % 7}`)}</span>
            <Strip slots={a.timeline![d]!} label="A" startMinute={a.startMinute + d * 1440} tx={tx} />
            <Strip slots={b.timeline![d]!} label="B" startMinute={b.startMinute + d * 1440} tx={tx} />
          </div>
        ))}
      </div>
      <ul class="legend">{ACTION_GROUPS.map((gr) => <li class={`g-${gr}`}><i class="sw" />{tx.k(`group.${gr}`)}</li>)}</ul>
    </>
  );
}

/** One day as a strip of coloured runs (one per activity group). */
function Strip({ slots, label, startMinute, tx }: { slots: string[]; label: string; startMinute: number; tx: Text }) {
  const runs: { group: string; from: number; n: number; acts: Set<string> }[] = [];
  slots.forEach((act, i) => {
    const gr = groupOf(act);
    const last = runs.at(-1);
    if (last && last.group === gr) { last.n++; last.acts.add(act); }
    else runs.push({ group: gr, from: i, n: 1, acts: new Set([act]) });
  });
  const at = (slot: number) => tx.clock(startMinute + slot * SLOT_MINUTES);
  return (
    <div class="strip-row">
      <b>{label}</b>
      <div class="strip">
        {runs.map((r) => (
          <i class={`g-${r.group}`} style={{ flexGrow: r.n }}
            title={`${at(r.from)}–${at(r.from + r.n)} ${tx.k(`group.${r.group}`)}: ${[...r.acts].map((x) => (x === 'walking' ? tx.k('group.move') : tx.act(x))).join(', ')}`} />
        ))}
      </div>
    </div>
  );
}
