import { PRESET_IDS, presetOf } from '../../brain/presets';
import { CodeEditor } from '../editor/CodeEditor';
import { useGame } from '../hooks';

export function CodePanel() {
  const g = useGame();
  const tx = g.text;
  const current = g.me.brain.preset ?? presetOf(g.me.brain.src);
  return (
    <>
      <h2>{g.life.people.length > 1 ? `${tx.name(g.me)}: ` : ''}{tx.t('code.title')}</h2>
      <p class="note">{tx.t('code.note')}</p>
      <div class="acts">
        {PRESET_IDS.map((p) => (
          <button aria-pressed={current === p} disabled={g.codeBusy} onClick={() => void g.loadPreset(p)}>
            {tx.preset(p)}
          </button>
        ))}
      </div>
      <label for="src">{tx.t('code.label')}</label>
      <CodeEditor id="src" value={g.draft} errorLine={g.codeErrorLine} describedBy="code-keys"
        onInput={(v) => { g.draft = v; g.codeErrorLine = null; g.changed(); }}
        onSubmit={() => void g.loadBrain(g.draft)} />
      <p class="note" id="code-keys">{tx.t('code.keys')}</p>
      <button class="go" disabled={g.codeBusy} onClick={() => void g.loadBrain(g.draft)}>{tx.t('code.load')}</button>
      <p class="msg" role="status">{g.codeMsg}</p>
    </>
  );
}
