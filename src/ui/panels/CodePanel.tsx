import { PRESET_IDS, presetOf } from '../../brain/presets';
import { useGame } from '../hooks';

export function CodePanel() {
  const g = useGame();
  const tx = g.text;
  const current = g.life.brain.preset ?? presetOf(g.life.brain.src);
  return (
    <>
      <h2>{tx.t('code.title')}</h2>
      <p class="note">{tx.t('code.note')}</p>
      <div class="acts">
        {PRESET_IDS.map((p) => (
          <button aria-pressed={current === p} disabled={g.codeBusy} onClick={() => void g.loadPreset(p)}>
            {tx.preset(p)}
          </button>
        ))}
      </div>
      <label for="src">{tx.t('code.label')}</label>
      <textarea id="src" class="code" spellcheck={false} autocapitalize="off" autocomplete="off"
        value={g.draft} onInput={(e) => { g.draft = (e.target as HTMLTextAreaElement).value; }} />
      <button class="go" disabled={g.codeBusy} onClick={() => void g.loadBrain(g.draft)}>{tx.t('code.load')}</button>
      <p class="msg" role="status">{g.codeMsg}</p>
    </>
  );
}
