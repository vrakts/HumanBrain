import { RULES } from '../../content';
import type { OptionScore } from '../../engine/state';
import { FACTORS, factorOf } from '../factors';
import { useGame } from '../hooks';

const r = (v: number) => Math.round(v);
const signed = (v: number) => (v > 0 ? `+${r(v)}` : `${r(v)}`);

/** Parts to draw: everything except the engine's "impossible" penalty, merged by factor. */
function drawable(o: OptionScore): [string, number][] {
  const m = new Map<string, number>();
  for (const [k, v] of Object.entries(o.parts)) {
    if (factorOf(k) === 'rules') continue;
    const f = factorOf(k);
    m.set(f, (m.get(f) ?? 0) + v);
  }
  const order = (k: string) => { const i = (FACTORS as readonly string[]).indexOf(k); return i < 0 ? 99 : i; };
  return [...m.entries()].filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => order(a[0]) - order(b[0]));
}

export function WhyPanel() {
  const g = useGame();
  const tx = g.text;
  const d = g.myDecisions[g.whyIndex];
  if (!d) return <><h2>{tx.t('tab.why')}</h2><p>{tx.t('why.nothing')}</p></>;

  const chosen = d.options.find((o) => o.id === d.chosen)!;
  const next = d.options.find((o) => o.id !== d.chosen)!;
  const selected = d.options.find((o) => o.id === g.whyOption) ?? chosen;

  // One shared scale for every row.
  let lo = 0, hi = 0;
  for (const o of d.options) {
    const ps = drawable(o);
    hi = Math.max(hi, ps.filter(([, v]) => v > 0).reduce((a, [, v]) => a + v, 0));
    lo = Math.max(lo, -ps.filter(([, v]) => v < 0).reduce((a, [, v]) => a + v, 0));
  }
  const span = hi + lo || 1;
  const zero = (lo / span) * 100;

  return (
    <>
      <h2>{g.life.people.length > 1 ? `${tx.name(g.me)}: ` : ''}{tx.t('why.title', { act: tx.act(d.chosen) })}</h2>
      <div class="acts why-nav">
        <button disabled={g.whyIndex >= g.myDecisions.length - 1} onClick={() => g.showDecision(g.whyIndex + 1)}><span aria-hidden="true">←</span> {tx.t('why.older')}</button>
        <span class="note">{tx.t('why.when', { when: tx.stamp(d.minute) })}</span>
        <button disabled={g.whyIndex === 0} onClick={() => g.showDecision(g.whyIndex - 1)}>{tx.t('why.newer')} <span aria-hidden="true">→</span></button>
      </div>
      <p class="why">
        {d.why === 'told'
          ? tx.t('why.told')
          : tx.t('why.summary', { n: d.options.length, act: tx.act(d.chosen), p: pct(chosen.p), next: tx.act(next.id), q: pct(next.p) })}
      </p>
      <p class="note">{tx.t('why.temperature', { t: d.temperature.toFixed(1), d: r((1 - (d.temperature - RULES.temperatureBase) / RULES.temperatureSpread) * 100) })}</p>

      <Legend />
      <p class="note">{tx.t('why.chart')}</p>
      <ul class="why-chart">
        {d.options.map((o) => {
          const parts = drawable(o);
          let left = zero, right = zero;
          const segs = parts.map(([k, v]) => {
            const w = (Math.abs(v) / span) * 100;
            const x = v > 0 ? right : left - w;
            if (v > 0) right += w; else left -= w;
            return <i class={`seg f-${k}`} style={{ left: `${x}%`, width: `${w}%` }} title={`${tx.part(k)}: ${signed(v)}`} />;
          });
          return (
            <li><button class={`why-row${o.id === d.chosen ? ' chosen' : ''}`} aria-pressed={o.id === selected.id}
              onClick={() => g.showDecision(g.whyIndex, o.id)}>
              <span class="name">{tx.act(o.id)}</span>
              <span class="track">
                <span class="zero" style={{ left: `${zero}%` }} />
                {segs}
                {engineTag(o, tx)}
              </span>
              <span class="num">{r(o.total)} · {pct(o.p)}%</span>
            </button></li>
          );
        })}
      </ul>

      <h2>{tx.t('mind.breakdown', { act: tx.act(selected.id) })}</h2>
      <table class="why-table">
        <thead><tr><th scope="col">{tx.t('why.factor')}</th><th scope="col">{tx.t('why.points')}</th></tr></thead>
        <tbody>
          {Object.entries(selected.parts).filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => (
            <tr><th scope="row"><i class={`sw f-${factorOf(k)}`} />{tx.part(k)}</th><td>{signed(v)}</td></tr>
          ))}
          <tr class="sum"><th scope="row">{tx.t('why.total')}</th><td>{signed(selected.total)}</td></tr>
          <tr><th scope="row">{tx.t('why.chance')}</th><td>{pct(selected.p)}%</td></tr>
        </tbody>
      </table>
      {selected.error && <p class="note">{tx.t('mind.error', { e: tx.brainError(selected.error) })}</p>}
    </>
  );
}

/** A short grey tag for the parts the engine adds (not drawn as bars: they would dwarf the rest). */
function engineTag(o: OptionScore, tx: ReturnType<typeof useGame>['text']) {
  const k = ['rules', 'busy', 'deal', 'grudge'].find((x) => o.parts[x]);
  if (!k) return null;
  return <em class="imp">{k === 'rules' ? tx.t('why.impossible') : `${tx.part(k)} ${Math.round(o.parts[k]!)}`}</em>;
}

function pct(p: number): string {
  return p < 0.01 ? '<1' : String(Math.round(p * 100));
}

function Legend() {
  const tx = useGame().text;
  return (
    <ul class="legend">
      {FACTORS.map((f) => <li><i class={`sw f-${f}`} />{tx.part(f)}</li>)}
      <li><i class="sw f-rules" />{tx.t('part.engine')}</li>
    </ul>
  );
}
