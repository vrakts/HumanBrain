import { useEffect } from 'preact/hooks';
import { NEED_IDS } from '../content';
import { Scene } from '../scene/Scene';
import type { Speed, Tab } from './game';
import { useFrame, useGame } from './hooks';
import { CharacterPanel } from './panels/CharacterPanel';
import { CodePanel } from './panels/CodePanel';
import { JournalPanel } from './panels/JournalPanel';
import { LabPanel } from './panels/LabPanel';
import { MindPanel } from './panels/MindPanel';
import { WhyPanel } from './panels/WhyPanel';
import { OrdersPanel } from './panels/OrdersPanel';
import { Tabs } from './Tabs';

export function App() {
  const g = useGame();
  useEffect(() => {
    const r = document.documentElement;
    r.lang = g.prefs.locale;
    if (g.prefs.theme === 'auto') delete r.dataset.theme;
    else r.dataset.theme = g.prefs.theme;
    if (g.ready) document.title = g.text.t('app.title');
  });
  useShortcuts();
  if (!g.ready) return <p class="pad">…</p>;
  const tx = g.text;
  return (
    <>
      <header>
        <h1>{tx.t('app.title')}</h1>
        <div class="head-right">
          <div class="clock" aria-live="off">{tx.header(g.life)}</div>
          <button class="lang" lang={g.prefs.locale === 'en' ? 'el' : 'en'} aria-label={tx.t('app.lang')}
            onClick={() => g.setPrefs({ locale: g.prefs.locale === 'en' ? 'el' : 'en' })}>
            {tx.t('app.langCode')}
          </button>
        </div>
      </header>
      <main>
        <section>
          <LiveScene />
          <Dilemma />
          <div class="pad">
            <Speeds />
            <Needs />
          </div>
        </section>
        <section class="pad">
          <Tabs />
          <div class="pan" role="tabpanel" id={`panel-${g.tab}`} aria-labelledby={`tab-${g.tab}`}>
            <Panel tab={g.tab} />
          </div>
        </section>
      </main>
    </>
  );
}

function Panel({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'mind': return <MindPanel />;
    case 'why': return <WhyPanel />;
    case 'lab': return <LabPanel />;
    case 'cmd': return <OrdersPanel />;
    case 'char': return <CharacterPanel />;
    case 'code': return <CodePanel />;
    case 'log': return <JournalPanel />;
  }
}

function LiveScene() {
  const g = useFrame();
  const now = performance.now();
  return (
    <Scene
      life={g.life}
      from={g.from}
      progress={g.progress}
      running={g.speed > 0 && g.life.dilemma === null}
      bubble={now < g.bubble.until ? g.bubble.text : null}
      label={g.text.t('scene.label', { name: g.text.name(g.life) })}
    />
  );
}

function Dilemma() {
  const g = useGame();
  const i = g.life.dilemma;
  if (i === null) return null;
  const tx = g.text;
  const d = tx.dilemma(i);
  const answer = (choice: number) => void g.command({ type: 'answer', choice });
  return (
    <div class="dilemma" role="region" aria-live="polite" aria-label={d.q}>
      <h2>{d.q}</h2>
      <div>
        {d.choices.map((c, k) => <button onClick={() => answer(k)}>{c}</button>)}
        <button class="self" onClick={() => answer(-1)}>{tx.t('dil.self')}</button>
      </div>
    </div>
  );
}

function Speeds() {
  const g = useGame();
  return (
    <div class="speeds" role="group" aria-label={g.text.t('speed.label')}>
      {([0, 1, 2, 3] as Speed[]).map((s) => (
        <button aria-pressed={g.speed === s} onClick={() => g.setSpeed(s)}>
          {g.text.k(`speed.${s}`)}
        </button>
      ))}
    </div>
  );
}

function Needs() {
  const g = useGame();
  return (
    <div class="needs">
      {NEED_IDS.map((n) => {
        const v = Math.round(g.life.needs[n]);
        return (
          <div class={v < 25 ? 'low' : ''}>
            <div class="row"><span id={`need-${n}`}>{g.text.k(`need.${n}`)}</span><b>{v}</b></div>
            <div class="bar" role="meter" aria-labelledby={`need-${n}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
              <i style={{ width: `${v}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Keys 0-3 set the speed, unless typing. */
function useShortcuts() {
  const g = useGame();
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, [contenteditable]')) return;
      if (/^[0-3]$/.test(e.key)) g.setSpeed(Number(e.key) as Speed);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [g]);
}
