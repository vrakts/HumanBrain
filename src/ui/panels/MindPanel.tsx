import { RULES } from '../../content';
import { activePhases } from '../../engine/body';
import type { OptionScore } from '../../engine/state';
import { useGame } from '../hooks';
import { LifeSoFar } from './LifeSoFar';

const PART_ORDER = ['need', 'clock', 'money', 'goal', 'ai', 'advice', 'effort', 'habit', 'bored', 'body', 'temp', 'people', 'home', 'mine', 'brain', 'busy', 'deal', 'grudge', 'rules'];

export function MindPanel() {
  const g = useGame();
  const tx = g.text;
  const life = g.me;
  const d = life.decision;
  let opts: OptionScore[] = d ? d.options.slice(0, RULES.topOptions) : [];
  if (d && !opts.some((o) => o.id === d.chosen)) {
    const c = d.options.find((o) => o.id === d.chosen);
    if (c) opts = [...opts.slice(0, -1), c];
  }

  const habits = Object.entries(life.habits).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => b[1] - a[1]);
  const good = habits.filter(([, v]) => v > 0).slice(0, 3).map(([k]) => tx.act(k)).join(', ') || tx.t('mind.nothing');
  const bad = habits.filter(([, v]) => v < 0).slice(-3).map(([k]) => tx.act(k)).join(', ') || tx.t('mind.nothing');

  return (
    <>
      <h2>{tx.t('mind.title')}</h2>
      <p class="why">
        {life.act ? tx.t('mind.now', { name: tx.name(life), act: tx.act(life.act), why: tx.reason(life.why) }) : tx.t('mind.thinking')}
      </p>
      {activePhases(g.life, life).map((a) => (
        <p class="note body">{tx.t('mind.body', { phase: tx.k(`rhythm.${a.rhythm}.${a.phase.id}`), day: a.day, days: a.days })}</p>
      ))}
      <div class="opts">
        {opts.map((o) => (
          <details class={o.id === life.act ? 'win1' : ''}>
            <summary>
              <div class="row">
                <span>{tx.act(o.id)}</span>
                <b>{tx.t('mind.score', { p: o.p < 0.01 ? '<1' : Math.round(o.p * 100), s: Math.round(o.total) })}</b>
              </div>
              <div class="bar"><i style={{ width: `${Math.max(1, o.p * 100)}%` }} /></div>
            </summary>
            <Breakdown o={o} />
          </details>
        ))}
      </div>
      <p class="note">{tx.t('mind.note')}</p>
      <h2>{tx.t('mind.learned')}</h2>
      <p>{habits.length ? tx.t('mind.habits', { good, bad }) : tx.t('mind.fresh')}</p>
      <LifeSoFar />
    </>
  );
}

function Breakdown({ o }: { o: OptionScore }) {
  const tx = useGame().text;
  const keys = Object.keys(o.parts).sort((a, b) => {
    const ia = PART_ORDER.indexOf(a), ib = PART_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return (
    <div class="parts">
      <p class="note">{tx.t('mind.breakdown', { act: tx.act(o.id) })}</p>
      <dl>
        {keys.filter((k) => Math.round(o.parts[k]! * 10) !== 0).map((k) => (
          <div><dt>{tx.part(k)}</dt><dd>{o.parts[k]! > 0 ? '+' : ''}{Math.round(o.parts[k]!)}</dd></div>
        ))}
      </dl>
      {o.error && <p class="note">{tx.t('mind.error', { e: tx.brainError(o.error) })}</p>}
    </div>
  );
}
