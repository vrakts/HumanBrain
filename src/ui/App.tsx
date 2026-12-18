import { useEffect } from 'preact/hooks';
import { NEED_IDS } from '../content';
import { feeling, outside } from '../engine/home';
import { suggestChoice } from '../engine/ai';
import { Scene } from '../scene/Scene';
import type { Speed, Tab } from './game';
import { useFrame, useGame } from './hooks';
import { CharacterPanel } from './panels/CharacterPanel';
import { CodePanel } from './panels/CodePanel';
import { JournalPanel } from './panels/JournalPanel';
import { LabPanel } from './panels/LabPanel';
import { MindPanel } from './panels/MindPanel';
import { OrdersPanel } from './panels/OrdersPanel';
import { WhyPanel } from './panels/WhyPanel';
import { WeekPanel } from './panels/WeekPanel';
import { Tabs } from './Tabs';
import { LivesDialog } from './Lives';
import { IntroDialog } from './Intro';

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
        <div class="clock" aria-live="off">{tx.header(g.life)}</div>
        <div class="head-right">
          <button class="icon" aria-label={tx.t('head.help')} onClick={() => g.openDialog('intro')}>?</button>
          <button class="icon" aria-pressed={g.prefs.sound} aria-label={tx.t('head.sound')} onClick={() => g.setSound(!g.prefs.sound)}>
            <span aria-hidden="true">{g.prefs.sound ? '♪' : '–'}</span>
          </button>
          <button class="icon" onClick={() => g.openDialog('lives')}>{tx.t('head.lives')}</button>
          <button class="lang" lang={g.prefs.locale === 'en' ? 'el' : 'en'} aria-label={tx.t('app.lang')}
            onClick={() => g.setPrefs({ locale: g.prefs.locale === 'en' ? 'el' : 'en' })}>
            {tx.t('app.langCode')}
          </button>
        </div>
      </header>
      {g.pwa.state.updateReady && (
        <div class="update" role="status">
          <span>{tx.t('pwa.update')}</span>
          <button onClick={() => void g.updateApp()}>{tx.t('pwa.updateNow')}</button>
        </div>
      )}
      <main>
        <section>
          <LiveScene />
          <Dilemma />
          <div class="pad">
            <Speeds />
            <People />
            <Needs />
            <Bond />
          </div>
        </section>
        <section class="pad">
          <Tabs />
          <div class="pan" role="tabpanel" id={`panel-${g.tab}`} aria-labelledby={`tab-${g.tab}`}>
            <Panel tab={g.tab} />
          </div>
        </section>
      </main>
      {g.dialog === 'lives' && <LivesDialog onClose={() => g.openDialog(null)} />}
      {g.dialog === 'intro' && <IntroDialog onClose={() => g.openDialog(null)} />}
    </>
  );
}

function Panel({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'mind': return <MindPanel />;
    case 'why': return <WhyPanel />;
    case 'week': return <WeekPanel />;
    case 'cmd': return <OrdersPanel />;
    case 'char': return <CharacterPanel />;
    case 'code': return <CodePanel />;
    case 'lab': return <LabPanel />;
    case 'log': return <JournalPanel />;
  }
}

function LiveScene() {
  const g = useFrame();
  const now = performance.now();
  const life = g.life;
  const tx = g.text;
  const bubbles = Object.fromEntries(life.people.map((p) => {
    const b = g.bubbles[p.id];
    return [p.id, b && now < b.until ? b.text : null];
  }));
  const names = life.people.map((p) => tx.name(p)).join(', ');
  return (
    <Scene
      life={life}
      from={g.from}
      progress={g.progress}
      running={g.speed > 0 && life.dilemma === null}
      bubbles={bubbles}
      label={tx.t('scene.label', { name: names })}
      hud={tx.t('home.temp', { inside: life.home.temp.toFixed(1), outside: outside(life.minute).toFixed(0) })}
      selected={g.who}
      onSelect={(id) => g.select(id)}
    />
  );
}

function Dilemma() {
  const g = useGame();
  const dl = g.life.dilemma;
  if (dl === null) return null;
  const p = g.life.people.find((x) => x.id === dl.who) ?? g.life.people[0]!;
  const tx = g.textFor(p);
  const d = tx.dilemma(dl.index);
  const answer = (choice: number) => void g.command({ type: 'answer', choice });
  const q = g.life.people.length > 1 ? `${tx.name(p)}: ${d.q}` : d.q;
  // With fresh advice, Thinkoula has an opinion.
  const tip = p.ai.advice > 0 ? d.choices[suggestChoice(p, dl.index)] : null;
  return (
    <div class="dilemma" role="region" aria-live="polite" aria-label={q}>
      <h2>{q}</h2>
      {tip && <p class="tip">{tx.t('ai.suggests', { choice: tip })}</p>}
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

/** Whose needs and mind the panels show (only with two people). */
function People() {
  const g = useGame();
  if (g.life.people.length < 2) return null;
  return (
    <div class="people" role="group" aria-label={g.text.t('who.label')} style={{ marginTop: '14px' }}>
      {g.life.people.map((p) => (
        <button aria-pressed={g.who === p.id} onClick={() => g.select(p.id)}>{g.text.name(p)}</button>
      ))}
    </div>
  );
}

function Needs() {
  const g = useGame();
  const me = g.me;
  return (
    <div class="needs">
      {NEED_IDS.map((n) => {
        const v = Math.round(me.needs[n]);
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

/** The relationship and the flat: meters, thermostat, mess. */
function Bond() {
  const g = useGame();
  const life = g.life;
  const tx = g.text;
  const r = life.relation;
  const [a, b] = life.people;
  const h = life.home;
  const feel = life.people.map((p) => g.textFor(p).t('home.feels', { name: tx.name(p), feel: tx.k(`feel.${feeling(life, p).feel}`) })).join(' · ');
  return (
    <div class="bond">
      {r && a && b && (
        <>
          <h2 style={{ fontSize: '16px' }}>{tx.t('bond.title', { a: tx.name(a), b: tx.name(b), rel: tx.k(`rel.${r.kind}`) })}</h2>
          {r.grudge && <p><span class="badge">{tx.t('bond.grudge')}</span></p>}
          <div class="meters">
            {(['closeness', 'trust', 'tension'] as const).map((k) => {
              const v = Math.round(r[k]);
              return (
                <div class={k}>
                  <div class="row"><span id={`bond-${k}`}>{tx.k(`meter.${k}`)}</span><b>{v}</b></div>
                  <div class="bar" role="meter" aria-labelledby={`bond-${k}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}><i style={{ width: `${v}%` }} /></div>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p class="note">
        {h.mode !== 'off' ? `${tx.t('home.device', { target: h.target.toFixed(1), mode: tx.k(`climate.${h.mode}`) })} · ` : ''}
        {feel}
        {r ? ` · ${tx.t('home.mess', { v: Math.round(h.mess) })}` : ''}
      </p>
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
      if (e.key === '?' && !g.dialog) g.openDialog('intro');
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [g]);
}
