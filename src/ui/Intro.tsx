// A short introduction for new players, in a few steps.
import { useState } from 'preact/hooks';
import { useGame } from './hooks';
import { Modal } from './Modal';

const STEPS = 5;

export function IntroDialog({ onClose }: { onClose(): void }) {
  const g = useGame();
  const tx = g.text;
  const [i, setI] = useState(0);
  const name = tx.name(g.me);
  const done = () => { g.setPrefs({ introSeen: true }); onClose(); };
  return (
    <Modal title={tx.t(`intro.${i}.title` as 'intro.0.title', { name })} onClose={done} closeLabel={tx.t('dialog.close')}>
      <p class="intro-text">{tx.t(`intro.${i}.text` as 'intro.0.text', { name })}</p>
      <p class="note" aria-live="polite">{tx.t('intro.step', { n: i + 1, of: STEPS })}</p>
      <div class="acts intro-nav">
        <button onClick={done}>{tx.t('intro.skip')}</button>
        <span />
        {i > 0 && <button onClick={() => setI(i - 1)}>{tx.t('intro.back')}</button>}
        {i < STEPS - 1
          ? <button class="go" onClick={() => setI(i + 1)}>{tx.t('intro.next')}</button>
          : <button class="go" onClick={done}>{tx.t('intro.start')}</button>}
      </div>
    </Modal>
  );
}
