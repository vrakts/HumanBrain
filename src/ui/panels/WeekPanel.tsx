// The weekly review: how the week went, in charts and in words.

import { SKILLS } from '../../content';
import type { DaySummary } from '../../engine/state';
import { ACTION_GROUPS } from '../factors';
import { useGame } from '../hooks';
import type { Text } from '../text';

const W = 320;
const H = 150;
const PAD = { l: 34, r: 64, t: 10, b: 22 };

interface Series {
  label: string;
  values: number[];
  cls: string;
  dashed?: boolean;
}

/** A small line chart with direct labels at the line ends and a title per point (hover). */
function LineChart({ series, days, max, unit, tx, title }: { series: Series[]; days: DaySummary[]; max: number; unit: string; tx: Text; title: string }) {
  const n = days.length;
  const x = (i: number) => PAD.l + (n > 1 ? (i / (n - 1)) * (W - PAD.l - PAD.r) : 0);
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const ticks = [0, max / 2, max];
  // Keep end labels apart.
  const ends = series.map((s) => ({ s, y: y(s.values.at(-1) ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i]!.y - ends[i - 1]!.y < 12) ends[i]!.y = ends[i - 1]!.y + 12;
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      {ticks.map((t) => (
        <g>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} class="grid" />
          <text x={PAD.l - 4} y={y(t) + 3} class="axis" text-anchor="end">{Math.round(t)}{unit}</text>
        </g>
      ))}
      {days.map((d, i) => <text x={x(i)} y={H - 6} class="axis" text-anchor="middle">{tx.k(`dayShort.${(d.day - 1) % 7}`)}</text>)}
      {series.map((s) => (
        <g class={s.cls}>
          <polyline class={`line${s.dashed ? ' dashed' : ''}`} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          {s.values.map((v, i) => (
            <circle cx={x(i)} cy={y(v)} r="4" class="pt"><title>{`${s.label}, ${tx.k(`day.${(days[i]!.day - 1) % 7}`)}: ${Math.round(v)}${unit}`}</title></circle>
          ))}
        </g>
      ))}
      {ends.map(({ s, y: ly }) => <text x={W - PAD.r + 8} y={ly + 4} class="lbl">{s.label}</text>)}
    </svg>
  );
}

/** Stacked bars of hours per activity group, one bar per day. */
function HoursChart({ days, who, tx, title }: { days: DaySummary[]; who: string; tx: Text; title: string }) {
  const n = days.length;
  const bw = (W - PAD.l - 8) / n;
  const y = (h: number) => (h / 24) * (H - PAD.t - PAD.b);
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      {[0, 12, 24].map((t) => (
        <g>
          <line x1={PAD.l} x2={W - 8} y1={H - PAD.b - y(t)} y2={H - PAD.b - y(t)} class="grid" />
          <text x={PAD.l - 4} y={H - PAD.b - y(t) + 3} class="axis" text-anchor="end">{t}h</text>
        </g>
      ))}
      {days.map((d, i) => {
        const hours = d.people[who]?.hours ?? {};
        let acc = 0;
        return (
          <g>
            {ACTION_GROUPS.map((g) => {
              const h = hours[g] ?? 0;
              if (h <= 0) return null;
              const top = H - PAD.b - y(acc + h);
              acc += h;
              return (
                <rect class={`g-${g} seg`} x={PAD.l + i * bw + 3} width={bw - 6} y={top} height={Math.max(0, y(h) - 2)} rx="2">
                  <title>{`${tx.k(`day.${(d.day - 1) % 7}`)}, ${tx.k(`group.${g}`)}: ${h.toFixed(1)}h`}</title>
                </rect>
              );
            })}
            <text x={PAD.l + i * bw + bw / 2} y={H - 6} class="axis" text-anchor="middle">{tx.k(`dayShort.${(d.day - 1) % 7}`)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function WeekPanel() {
  const g = useGame();
  const tx = g.text;
  const life = g.life;
  const done = g.weeksDone;
  if (done === 0) return <><h2>{tx.t('tab.week')}</h2><p>{tx.t('week.none')}</p></>;
  const n = Math.min(g.week ?? done, done);
  const days = life.days.filter((d) => d.day > (n - 1) * 7 && d.day <= n * 7);
  const before = life.days.find((d) => d.day === (n - 1) * 7);
  const me = g.me;
  const people = life.people.filter((p) => days.some((d) => d.people[p.id]));
  const go = (k: number) => { g.week = k; g.changed(); };
  // Notable things only (answers to dilemmas are in the journal).
  const events = days.flatMap((d) => d.events).filter((e) => e.msg.k !== 'dilemma');
  const first = days[0]?.people[me.id];
  const startSkills = before?.people[me.id]?.skills ?? first?.skills;
  const lastSkills = days.at(-1)?.people[me.id]?.skills;
  return (
    <>
      <div class="acts why-nav">
        <button disabled={n <= 1} onClick={() => go(n - 1)} aria-label={tx.t('week.prev')}><span aria-hidden="true">←</span></button>
        <h2>{tx.t('week.title', { n })}</h2>
        <button disabled={n >= done} onClick={() => go(n + 1)} aria-label={tx.t('week.next')}><span aria-hidden="true">→</span></button>
      </div>

      <h3>{tx.t('week.well')}</h3>
      <LineChart days={days} max={100} unit="" tx={tx} title={tx.t('week.well')}
        series={people.map((p, i) => ({ label: tx.name(p), values: days.map((d) => d.people[p.id]?.well ?? 0), cls: `s${i + 1}` }))} />

      <h3>{tx.t('week.money')}</h3>
      <LineChart days={days} tx={tx} unit="€" title={tx.t('week.money')}
        max={Math.max(100, ...days.map((d) => Math.max(d.money, d.debt))) * 1.1}
        series={[
          { label: tx.t('week.money.label'), values: days.map((d) => d.money), cls: 'g-food' },
          ...(days.some((d) => d.debt > 0) ? [{ label: tx.t('week.debt.label'), values: days.map((d) => d.debt), cls: 'g-move', dashed: true }] : []),
        ]} />

      <h3>{tx.t('week.hours', { name: tx.name(me) })}</h3>
      <HoursChart days={days} who={me.id} tx={tx} title={tx.t('week.hours', { name: tx.name(me) })} />
      <ul class="legend">{ACTION_GROUPS.map((gr) => <li class={`g-${gr}`}><i class="sw" />{tx.k(`group.${gr}`)}</li>)}</ul>

      {lastSkills && startSkills && (
        <>
          <h3>{tx.t('week.skills', { name: tx.name(me) })}</h3>
          <table class="why-table">
            <tbody>
              {SKILLS.map((k) => {
                const d = lastSkills[k.id] - startSkills[k.id];
                return <tr><th scope="row">{tx.k(`skill.${k.id}`)}</th><td>{Math.round(lastSkills[k.id])}</td><td>{d >= 0 ? '+' : ''}{d.toFixed(1)}</td></tr>;
              })}
            </tbody>
          </table>
        </>
      )}

      <h3>{tx.t('week.highlights')}</h3>
      {events.length ? (
        <ul class="log">
          {events.map((e) => <li><time>{tx.stamp(e.minute)}</time><span>{tx.entry(e)}</span></li>)}
        </ul>
      ) : <p class="note">{tx.t('week.nothing')}</p>}

      <details>
        <summary>{tx.t('week.table')}</summary>
        <table class="why-table lab-table">
          <thead><tr><th scope="col">{tx.t('week.day')}</th>{people.map((p) => <th scope="col">{tx.name(p)}</th>)}<th scope="col">{tx.t('week.money.label')}</th><th scope="col">{tx.t('week.debt.label')}</th></tr></thead>
          <tbody>
            {days.map((d) => (
              <tr>
                <th scope="row">{tx.k(`day.${(d.day - 1) % 7}`)}</th>
                {people.map((p) => <td>{Math.round(d.people[p.id]?.well ?? 0)}</td>)}
                <td>{Math.round(d.money)} €</td>
                <td>{Math.round(d.debt)} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
