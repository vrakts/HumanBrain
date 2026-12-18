// Saved lives: continue one, start a new one, delete, export and import.
import { useEffect, useRef, useState } from 'preact/hooks';
import { PROFILES } from '../content';
import { useGame } from './hooks';
import { Modal } from './Modal';

export function LivesDialog({ onClose }: { onClose(): void }) {
  const g = useGame();
  const tx = g.text;
  const [sure, setSure] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { void g.refreshLives(); }, [g]);

  const fmt = (iso: string) => new Date(iso).toLocaleString(g.prefs.locale === 'el' ? 'el-GR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const del = (id: string) => {
    if (sure !== id) { setSure(id); setTimeout(() => setSure((x) => (x === id ? null : x)), 4000); return; }
    setSure(null);
    void g.deleteLife(id);
  };
  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      await g.importFile(f);
      setMsg(g.text.t('char.imported'));
    } catch (err) {
      setMsg(g.text.t('char.importFailed', { e: (err as Error).message }));
    }
  };

  return (
    <Modal title={tx.t('lives.title')} onClose={onClose} closeLabel={tx.t('dialog.close')}>
      <p class="note">{tx.t('lives.note')}</p>
      <ul class="lives">
        {g.lives.map((m) => {
          const names = m.people.map((p) => tx.name(p)).join(' & ');
          const current = m.id === g.lifeId;
          return (
            <li class={current ? 'current' : ''}>
              <div>
                <b>{names}</b>{current && <span class="badge">{tx.t('lives.current')}</span>}
                <div class="note">{tx.t('lives.meta', { day: m.day, money: m.money, saved: fmt(m.savedAt) })}</div>
              </div>
              <div class="acts">
                {!current && <button onClick={() => { void g.switchLife(m.id); onClose(); }}>{tx.t('lives.continue')}</button>}
                <button onClick={() => del(m.id)} aria-label={`${sure === m.id ? tx.t('lives.sure') : tx.t('lives.delete')}: ${names}`}>{sure === m.id ? tx.t('lives.sure') : tx.t('lives.delete')}</button>
              </div>
            </li>
          );
        })}
      </ul>
      <h3>{tx.t('lives.new')}</h3>
      <div class="acts">
        {PROFILES.map((p) => (
          <button class="go" onClick={() => { void g.newLife(p.id); onClose(); }}>{tx.t('lives.newAs', { who: tx.k(`profile.${p.id}.label`) })}</button>
        ))}
      </div>
      <h3>{tx.t('char.saves')}</h3>
      <div class="acts">
        <button onClick={() => g.exportFile()}>{tx.t('char.export')}</button>
        <button onClick={() => fileRef.current?.click()}>{tx.t('char.import')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e)} />
      </div>
      <p class="note" role="status">{msg}</p>
    </Modal>
  );
}
