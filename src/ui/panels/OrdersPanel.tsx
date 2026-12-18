import { ACTIONS, EVENTS } from '../../content';
import { useGame } from '../hooks';

export function OrdersPanel() {
  const g = useGame();
  const tx = g.text;
  return (
    <>
      <h2>{g.life.people.length > 1 ? `${tx.name(g.me)}: ` : ''}{tx.t('cmd.title')}</h2>
      <p class="note">{tx.t('cmd.note')}</p>
      <p class="answer" role="status">{g.orderMsg}</p>
      <div class="acts">
        {ACTIONS.map((a) => <button onClick={() => void g.order(a.id)}>{tx.act(a.id)}</button>)}
      </div>
      <h2>{tx.t('cmd.events')}</h2>
      <div class="acts">
        {EVENTS.filter((e) => !e.hidden).map((e) => <button onClick={() => void g.event(e.id)}>{tx.k(`ev.${e.id}`)}</button>)}
        <button disabled={g.life.dilemma !== null} onClick={() => void g.command({ type: 'randomDilemma' })}>
          {tx.t('cmd.randomDilemma')}
        </button>
      </div>
    </>
  );
}
