import { useRef, useState } from 'preact/hooks';
import { PROFILES, TRAIT_IDS, profileById, type TraitId } from '../../content';
import { LOCALES, translate } from '../../i18n';
import type { Theme } from '../prefs';
import { useGame } from '../hooks';

export function CharacterPanel() {
  const g = useGame();
  const tx = g.text;
  const life = g.life;
  const [sure, setSure] = useState(false);
  const [fileMsg, setFileMsg] = useState('');
  const [traits, setTraits] = useState<Record<string, number> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = traits ?? life.traits;

  const commitTraits = (k: TraitId, v: number) => {
    const t = { ...life.traits, [k]: v };
    setTraits(null);
    void g.command({ type: 'traits', traits: t });
  };

  const reset = () => {
    if (!sure) {
      setSure(true);
      setTimeout(() => setSure(false), 4000);
      return;
    }
    setSure(false);
    void g.newLife();
  };

  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      await g.importFile(f);
      setFileMsg(g.text.t('char.imported'));
    } catch (err) {
      setFileMsg(g.text.t('char.importFailed', { e: (err as Error).message }));
    }
  };

  return (
    <>
      <h2>{tx.t('char.title')}</h2>
      <label>
        {tx.t('char.name')}
        <input class="text" maxLength={16} value={life.name} placeholder={tx.name({ ...life, name: '' })}
          onChange={(e) => void g.command({ type: 'name', name: (e.target as HTMLInputElement).value })} />
      </label>

      <fieldset>
        <legend>{tx.t('char.gender')}</legend>
        <div class="acts" role="radiogroup">
          {PROFILES.map((p) => (
            <button role="radio" aria-checked={life.profile === p.id}
              onClick={() => void g.command({ type: 'profile', profile: p.id })}>
              {tx.k(`profile.${p.id}.label`)}
            </button>
          ))}
        </div>
        <p class="note">{tx.t('char.genderNote')}</p>
      </fieldset>

      {profileById(life.profile).rhythms.map((id) => (
        <div>
          <label class="chk">
            <input type="checkbox" checked={life.rhythms[id]?.on ?? false}
              onChange={(e) => void g.command({ type: 'rhythm', id, on: (e.target as HTMLInputElement).checked })} />
            {tx.k(`rhythm.${id}.label`)}
          </label>
          <p class="note">{tx.k(`rhythm.${id}.note`)}</p>
        </div>
      ))}

      <div class="traits">
        {TRAIT_IDS.map((k) => (
          <div>
            <label for={`t-${k}`} class="row"><span>{tx.k(`trait.${k}`)}</span><b>{Math.round(shown[k]! * 100)}</b></label>
            <input type="range" id={`t-${k}`} min={0} max={100} value={Math.round(shown[k]! * 100)}
              onInput={(e) => setTraits({ ...shown, [k]: Number((e.target as HTMLInputElement).value) / 100 })}
              onChange={(e) => commitTraits(k, Number((e.target as HTMLInputElement).value) / 100)} />
          </div>
        ))}
      </div>

      <label class="chk">
        <input type="checkbox" checked={life.auto} onChange={(e) => void g.command({ type: 'auto', on: (e.target as HTMLInputElement).checked })} />
        {tx.t('char.auto')}
      </label>
      <button onClick={reset}>{sure ? tx.t('char.sure') : tx.t('char.reset')}</button>

      <h2>{tx.t('char.saves')}</h2>
      <div class="acts">
        <button onClick={() => g.exportFile()}>{tx.t('char.export')}</button>
        <button onClick={() => fileRef.current?.click()}>{tx.t('char.import')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e)} />
      </div>
      <p class="note" role="status">{fileMsg}</p>
      <p class="note">{tx.t('char.seed', { seed: life.seed })}</p>

      <h2>{tx.t('char.settings')}</h2>
      <fieldset>
        <legend>{tx.t('char.language')}</legend>
        <div class="acts">
          {LOCALES.map((l) => (
            <button aria-pressed={g.prefs.locale === l} lang={l} onClick={() => g.setPrefs({ locale: l })}>
              {translate(l === 'en' ? 'el' : 'en', 'app.lang')}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{tx.t('char.theme')}</legend>
        <div class="acts">
          {(['auto', 'light', 'dark'] as Theme[]).map((th) => (
            <button aria-pressed={g.prefs.theme === th} onClick={() => g.setPrefs({ theme: th })}>{tx.k(`theme.${th}`)}</button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
