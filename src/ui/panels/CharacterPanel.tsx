import { useRef, useState } from 'preact/hooks';
import { AGREEMENTS, PROFILES, TRAIT_IDS, profileById, type Appearance, type RelationKind, type TraitId } from '../../content';
import { agreeChance } from '../../engine/life';
import { LOCALES, translate } from '../../i18n';
import type { Theme } from '../prefs';
import { useGame } from '../hooks';
import type { Text } from '../text';

const SKINS = ['#f3c7a5', '#efb48c', '#e9a982', '#c98b5e', '#9c6643', '#6b432a'];
const HAIRS = ['#1d1410', '#3a2418', '#5a2e1a', '#8a5a2b', '#c89b55', '#9a9a9a'];
const SHIRTS: [string, string][] = [['#e4452e', '#b92c18'], ['#2f9e8f', '#1f6f64'], ['#3d55c9', '#2c3d96'], ['#ffc933', '#c98a1b'], ['#8a5cc9', '#62409a'], ['#1a2145', '#0d1230']];

/** Two-press confirmation for destructive buttons. */
function useSure(): [boolean, () => boolean] {
  const [sure, setSure] = useState(false);
  return [sure, () => {
    if (sure) { setSure(false); return true; }
    setSure(true);
    setTimeout(() => setSure(false), 4000);
    return false;
  }];
}

export function CharacterPanel() {
  const g = useGame();
  const tx = g.text;
  const me = g.me;
  const [sureReset, askReset] = useSure();
  const [fileMsg, setFileMsg] = useState('');
  const [traits, setTraits] = useState<Record<string, number> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = traits ?? me.traits;
  const who = me.id;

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
        <input class="text" maxLength={16} value={me.name} placeholder={tx.name({ ...me, name: '' })}
          onChange={(e) => void g.command({ type: 'name', name: (e.target as HTMLInputElement).value, who })} />
      </label>

      <fieldset>
        <legend>{tx.t('char.gender')}</legend>
        <div class="acts" role="radiogroup">
          {PROFILES.map((p) => (
            <button role="radio" aria-checked={me.profile === p.id}
              onClick={() => void g.command({ type: 'profile', profile: p.id, who })}>
              {tx.k(`profile.${p.id}.label`)}
            </button>
          ))}
        </div>
        <p class="note">{tx.t('char.genderNote')}</p>
      </fieldset>

      {profileById(me.profile).rhythms.map((id) => (
        <div>
          <label class="chk">
            <input type="checkbox" checked={me.rhythms[id]?.on ?? false}
              onChange={(e) => void g.command({ type: 'rhythm', id, on: (e.target as HTMLInputElement).checked, who })} />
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
              onChange={(e) => { setTraits(null); void g.command({ type: 'traits', traits: { ...me.traits, [k as TraitId]: Number((e.target as HTMLInputElement).value) / 100 }, who }); }} />
          </div>
        ))}
      </div>

      <h2>{tx.t('char.look')}</h2>
      <Looks look={me.appearance} tx={tx} onChange={(appearance) => void g.command({ type: 'appearance', appearance, who })} />

      <Household />

      <label class="chk">
        <input type="checkbox" checked={g.life.auto} onChange={(e) => void g.command({ type: 'auto', on: (e.target as HTMLInputElement).checked })} />
        {tx.t('char.auto')}
      </label>
      <button onClick={() => askReset() && void g.newLife()}>{sureReset ? tx.t('char.sure') : tx.t('char.reset')}</button>

      <h2>{tx.t('char.saves')}</h2>
      <div class="acts">
        <button onClick={() => g.exportFile()}>{tx.t('char.export')}</button>
        <button onClick={() => fileRef.current?.click()}>{tx.t('char.import')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e)} />
      </div>
      <p class="note" role="status">{fileMsg}</p>
      <p class="note">{tx.t('char.seed', { seed: g.life.seed })}</p>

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

/** Hair, beard and colours. */
function Looks({ look, tx, onChange, idp = 'me' }: { look: Appearance; tx: Text; onChange(a: Appearance): void; idp?: string }) {
  const set = (p: Partial<Appearance>) => onChange({ ...look, ...p });
  const swatches = (label: string, colours: string[], value: string, pick: (c: string, i: number) => void) => (
    <fieldset>
      <legend>{label}</legend>
      <div class="swatches" role="radiogroup">
        {colours.map((c, i) => (
          <button role="radio" aria-checked={value === c} style={{ background: c }}
            aria-label={tx.t('look.colour', { n: i + 1 })} onClick={() => pick(c, i)} />
        ))}
      </div>
    </fieldset>
  );
  return (
    <div class="traits" id={`look-${idp}`}>
      <fieldset>
        <legend>{tx.t('look.hair')}</legend>
        <div class="acts" role="radiogroup">
          {(['short', 'long'] as const).map((h) => (
            <button role="radio" aria-checked={look.hair === h} onClick={() => set({ hair: h })}>{tx.k(`look.${h}`)}</button>
          ))}
          <button aria-pressed={look.beard} onClick={() => set({ beard: !look.beard })}>{tx.t('look.beard')}</button>
        </div>
      </fieldset>
      {swatches(tx.t('look.skin'), SKINS, look.skin, (c) => set({ skin: c }))}
      {swatches(tx.t('look.hairColor'), HAIRS, look.hairColor, (c) => set({ hairColor: c }))}
      {swatches(tx.t('look.shirt'), SHIRTS.map((s) => s[0]), look.shirt, (_c, i) => set({ shirt: SHIRTS[i]![0], shirtShade: SHIRTS[i]![1] }))}
    </div>
  );
}

/** Someone moving in or out, the relationship and house rules. */
function Household() {
  const g = useGame();
  const tx = g.text;
  const life = g.life;
  const [sureOut, askOut] = useSure();
  const [profile, setProfile] = useState(life.people[0]!.profile === 'man' ? 'woman' : 'man');
  const [name, setName] = useState('');
  const [relation, setRelation] = useState<RelationKind>('partner');
  const [look, setLook] = useState<Appearance>(profileById(profile).appearance);

  if (life.people.length < 2) {
    return (
      <>
        <h2>{tx.t('household.title')}</h2>
        <p class="note">{tx.t('household.note')}</p>
        <label>
          {tx.t('household.name')}
          <input class="text" maxLength={16} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)}
            placeholder={tx.name({ name: '', profile })} />
        </label>
        <fieldset>
          <legend>{tx.t('household.who')}</legend>
          <div class="acts" role="radiogroup">
            {PROFILES.map((p) => (
              <button role="radio" aria-checked={profile === p.id} onClick={() => { setProfile(p.id); setLook(p.appearance); }}>
                {tx.k(`profile.${p.id}.label`)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{tx.t('household.relation')}</legend>
          <div class="acts" role="radiogroup">
            {(['partner', 'roommate'] as const).map((r) => (
              <button role="radio" aria-checked={relation === r} onClick={() => setRelation(r)}>{tx.k(`rel.${r}`)}</button>
            ))}
          </div>
        </fieldset>
        <Looks look={look} tx={tx} onChange={setLook} idp="new" />
        <button class="go" onClick={() => void g.moveIn({ profile, name: name.trim(), appearance: look, relation })}>{tx.t('household.moveIn')}</button>
      </>
    );
  }

  const r = life.relation!;
  const other = life.people.find((p) => p.id !== life.people[0]!.id)!;
  const chance = Math.round(agreeChance(life) * 100);
  return (
    <>
      <h2>{tx.t('household.title')}</h2>
      <fieldset>
        <legend>{tx.t('household.relation')}</legend>
        <div class="acts" role="radiogroup">
          {(['partner', 'roommate'] as const).map((k) => (
            <button role="radio" aria-checked={r.kind === k} onClick={() => void g.command({ type: 'relation', kind: k })}>{tx.k(`rel.${k}`)}</button>
          ))}
        </div>
      </fieldset>
      <h2>{tx.t('household.deals')}</h2>
      <p class="note">{tx.t('household.dealsNote', { p: chance })}</p>
      <div>
        {AGREEMENTS.map((a) => {
          const on = life.agreements.includes(a.id);
          return (
            <div class="deal">
              <div class="acts">
                <b>{tx.k(`deal.${a.id}.name`)}</b>
                <button aria-pressed={on} onClick={() => void g.command({ type: 'agreement', id: a.id, on: !on })}>
                  {on ? tx.t('household.drop') : tx.t('household.propose')}
                </button>
              </div>
              <span class="note">{tx.k(`deal.${a.id}.desc`)}</span>
            </div>
          );
        })}
      </div>
      <button onClick={() => askOut() && void g.moveOut(other.id)}>
        {sureOut ? tx.t('household.sure') : tx.t('household.moveOut', { name: tx.name(other) })}
      </button>
    </>
  );
}
