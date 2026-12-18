import { CAREER, DEBT, GOALS, ITEMS, SKILLS } from '../../content';
import { goalProgress } from '../../engine/progress';
import { aiLimit, devices } from '../../engine/ai';
import { useGame } from '../hooks';

/** Job, skills, goal: the long-term side of the selected person's life. */
export function LifeSoFar() {
  const g = useGame();
  const tx = g.text;
  const life = g.life;
  const me = g.me;
  const c = me.career;
  const missing = ITEMS.filter((i) => !life.items.includes(i));
  const meter = (id: string, label: string, v: number, extra = '') => (
    <div>
      <div class="row"><span id={id}>{label}</span><b>{Math.round(v)}{extra}</b></div>
      <div class="bar" role="meter" aria-labelledby={id} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}><i style={{ width: `${v}%` }} /></div>
    </div>
  );
  return (
    <>
      <h2>{tx.t('life.title')}</h2>
      <p>{c.employed ? tx.t('life.job', { title: tx.title(c.level), pay: CAREER[c.level]!.pay }) : tx.t('life.jobless')}</p>
      {c.employed && meter('perf', tx.t('life.perf'), c.perf, c.warnings ? ` · ${tx.t('life.warnings', { n: c.warnings })}` : '')}
      <h2 style={{ fontSize: '16px' }}>{tx.t('life.skills')}</h2>
      <div class="skills">
        {SKILLS.map((k) => meter(`sk-${k.id}`, tx.k(`skill.${k.id}`), me.skills[k.id]))}
      </div>
      {me.freelance >= 1 && <p class="note">{tx.t('life.freelance', { v: Math.round(me.freelance) })}</p>}
      {missing.length > 0 && <p class="note">{tx.t('life.missing', { items: missing.map((i) => tx.k(`item.${i}`)).join(', ') })}</p>}
      {life.debt >= 1 && <p class="note">{tx.t('life.debt', { p: (DEBT.dailyInterest * 100).toFixed(1) })}</p>}

      <h2 style={{ fontSize: '16px' }}>{tx.t('ai.title')}</h2>
      {devices(life).length === 0 ? <p class="note">{tx.t('ai.none')}</p> : (
        <>
          <p class="note">{tx.t('ai.devices', { list: devices(life).map((d) => tx.k(`item.${d}`)).join(', ') })}</p>
          <p>{me.ai.plusUntil > life.minute
            ? tx.t('ai.plan.plus', { day: Math.floor(me.ai.plusUntil / 1440) + 1, used: me.ai.used, limit: aiLimit(life, me) })
            : tx.t('ai.plan.free', { used: me.ai.used, limit: aiLimit(life, me) })}</p>
          {me.ai.advice > 0 && <p class="note">{tx.t('ai.advice', { m: me.ai.advice })}</p>}
          <p class="note">{tx.t('ai.note')}</p>
        </>
      )}

      <fieldset>
        <legend>{tx.t('life.goal')}</legend>
        <div class="acts" role="radiogroup" aria-label={tx.t('life.setGoal')}>
          <button role="radio" aria-checked={me.goal === null} onClick={() => void g.command({ type: 'goal', goal: null, who: me.id })}>{tx.t('life.goalNone')}</button>
          {GOALS.filter((x) => !me.goalsDone.includes(x.id)).map((x) => (
            <button role="radio" aria-checked={me.goal === x.id} onClick={() => void g.command({ type: 'goal', goal: x.id, who: me.id })}>{tx.k(`goal.${x.id}`)}</button>
          ))}
        </div>
        {me.goal && meter('goal', tx.k(`goal.${me.goal}`), goalProgress(life, me) * 100, '%')}
        <p class="note">{tx.t('life.goalNote')}</p>
        {me.goalsDone.length > 0 && <p>{tx.t('life.done', { goals: me.goalsDone.map((x) => tx.k(`goal.${x}`)).join(', ') })}</p>}
      </fieldset>
    </>
  );
}
