import { useGame } from '../hooks';

export function JournalPanel() {
  const g = useGame();
  const tx = g.text;
  return (
    <>
      <h2>{tx.t('log.title')}</h2>
      <ul class="log">
        {g.life.log.map((l) => (
          <li><time>{tx.stamp(l.minute)}</time><span>{tx.msg(l.msg)}</span></li>
        ))}
      </ul>
    </>
  );
}
