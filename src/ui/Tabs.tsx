import type { Tab } from './game';
import { useGame } from './hooks';

const TABS: Tab[] = ['mind', 'why', 'cmd', 'code', 'lab', 'char', 'log'];

/** ARIA tabs: arrow keys, Home and End move between them. */
export function Tabs() {
  const g = useGame();
  const go = (t: Tab) => {
    g.tab = t;
    g.changed();
    requestAnimationFrame(() => document.getElementById(`tab-${t}`)?.focus());
  };
  const onKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(g.tab);
    const n = TABS.length;
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    go(TABS[k % n]!);
  };
  return (
    <div class="tabs" role="tablist" onKeyDown={onKey}>
      {TABS.map((t) => (
        <button role="tab" id={`tab-${t}`} aria-selected={g.tab === t} aria-controls={`panel-${t}`}
          tabIndex={g.tab === t ? 0 : -1} onClick={() => go(t)}>
          {g.text.k(`tab.${t}`)}
        </button>
      ))}
    </div>
  );
}
