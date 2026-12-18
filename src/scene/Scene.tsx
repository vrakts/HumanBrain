// The live scene. Reads engine state and draws it; positions are interpolated
// between the last two game minutes so movement looks smooth at any speed.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { actionById } from '../content';
import { deviceRunning } from '../engine/home';
import { isAsleep, isThere, spotFor } from '../engine/life';
import type { LifeState, Person as PersonState, Point } from '../engine/state';
import { Building } from './Building';
import { Person } from './Person';
import { ROOMS } from './rooms';
import { daylight, orb, skyColor } from './sky';

export interface SceneProps {
  life: LifeState;
  /** Where each person was before the last steps, and how far (0..1) towards now. */
  from: Record<string, Point>;
  progress: number;
  running: boolean;
  bubbles: Record<string, string | null>;
  label: string;
  /** Text over the sky: temperatures. */
  hud: string;
  selected: string;
  onSelect(id: string): void;
}

const STARS: [number, number, number][] = [[40, 14, 1.2], [110, 26, 1], [170, 10, 1.3], [250, 22, 1], [330, 12, 1.3], [375, 30, 1]];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Drawn { p: PersonState; x: number; y: number; tf: string; dir: number; anim: string; eyes: boolean; head: number }

function place(life: LifeState, p: PersonState, from: Point | undefined, progress: number, running: boolean): Drawn {
  const a = p.act ? actionById(p.act) : null;
  const there = isThere(p);
  const pose = there && a && p.waiting === 0 ? spotFor(life, p, a).pose : 'stand';
  const f = from ?? p.pos;
  // Interpolate, unless the jump is a teleport (load, new life).
  const far = Math.abs(f.x - p.pos.x) + Math.abs(f.y - p.pos.y) > 120;
  const px = far ? p.pos.x : lerp(f.x, p.pos.x, progress);
  const py = far ? p.pos.y : lerp(f.y, p.pos.y, progress);
  let x = px;
  let y = py;
  let tf = '';
  const second = life.people.indexOf(p) > 0;
  if (pose === 'lie') { tf = 'rotate(-90) translate(0 2)'; x = px + 29 - (second ? 14 : 0); y = py - 30 - (second ? 7 : 0); }
  else if (pose === 'sofa') y = py - 8;
  else if (pose === 'sit') y = py - 4;
  const next = p.path[0];
  const dir = next && next.x < p.pos.x ? -1 : 1;
  const walking = !there && !!next && running;
  const anim = walking ? 'walk' : there && running && a?.anim && p.waiting === 0 ? a.anim : running && pose === 'stand' ? 'idle' : '';
  const eyes = !(isAsleep(p) || (there && a?.id === 'nap'));
  return { p, x, y, tf, dir, anim, eyes, head: pose === 'lie' ? y - 24 : y - 70 };
}

export function Scene({ life, from, progress, running, bubbles, label, hud, selected, onSelect }: SceneProps) {
  const hour = ((life.minute / 60) % 24) + progress / 60;
  const day = daylight(hour);
  const sky = skyColor(hour);
  const o = orb(hour);
  const drawn = life.people.map((p) => place(life, p, from[p.id], progress, running));
  const screenUser = life.people.find((p) => p.act && isThere(p) && p.waiting === 0 && actionById(p.act).screen);
  const screen = screenUser ? actionById(screenUser.act!).screen! : '#4d5894';
  const dev = deviceRunning(life.home);
  const mess = life.home.mess;
  const many = life.people.length > 1;
  const doing = (id: string) => life.people.some((p) => p.act === id && isThere(p) && p.waiting === 0);
  const watching = doing('tv') || doing('movie');
  const liftY = (drawn.find((d) => d.p.pos.x === 200) ?? drawn[0])?.p.pos.y ?? 148;

  return (
    <div class="stage">
      <svg viewBox="0 0 400 356" role="img" aria-label={label}>
        <rect width="400" height="356" fill={sky} />
        <g fill="#fff" opacity={1 - day}>
          {STARS.map(([cx, cy, r]) => <circle cx={cx} cy={cy} r={r} />)}
        </g>
        <circle r="11" cx={o.cx} cy={o.cy} fill={o.sun ? '#ffc933' : '#e6ebff'} />
        <Building win={sky} />
        <rect x="358" y="194" width="24" height="15" fill={screen} />
        {/* radiator / air conditioning */}
        <rect x="316" y="226" width="16" height="12" rx="2" fill={dev === 'heat' ? '#ff7a62' : dev === 'cool' ? '#8fdcd5' : '#d7dbef'} />
        <path d="M320 228v8M324 228v8M328 228v8" stroke="#6b7398" stroke-width="1" />
        {/* open window */}
        {life.home.window > 0 && <path d="M115 71l38 30" stroke="#fff" stroke-width="2" />}
        {/* dishes pile up when the flat is messy */}
        {mess > 45 && <g fill="#f4f8ff" stroke="#8b94bd" stroke-width=".8"><rect x="128" y="214" width="10" height="3" rx="1" /><rect x="129" y="211" width="9" height="3" rx="1" /></g>}
        {mess > 70 && <g fill="#f4f8ff" stroke="#8b94bd" stroke-width=".8"><rect x="140" y="214" width="8" height="3" rx="1" /><rect x="130" y="208" width="7" height="3" rx="1" /><circle cx="322" cy="246" r="3" fill="#ffc933" /><rect x="350" y="244" width="9" height="3" fill="#e4593f" /></g>}
        {/* the lift follows whoever is riding it */}
        <rect x="188" width="24" height="60" y={liftY - 58} fill="#c9d2f3" opacity=".55" />
        <g fill="#0d1230">
          {ROOMS.map((r) => {
            const lit = life.people.some((p) => !isAsleep(p) && r.floor === p.pos.floor && p.pos.x >= r.from && p.pos.x <= r.to);
            return <rect x={r.x} y={r.y} width={r.w} height={r.h} opacity={lit ? 0 : (1 - day) * (r.outdoor ? 0.3 : 0.58)} />;
          })}
        </g>
        {/* the TV (gone if the bailiff took it), flickering while someone watches */}
        {life.items.includes('tv') && (
          <g>
            <rect x="248" y="164" width="44" height="28" rx="2" fill="#1a2145" />
            <rect x="251" y="167" width="38" height="22" fill={watching ? '#8fd0ee' : '#2c3563'} class={watching && running ? 'flicker' : ''} />
          </g>
        )}
        <Effects life={life} drawn={drawn} running={running} />
        {drawn.map((d) => (
          <g transform={`translate(${d.x} ${d.y})`} class={`${d.anim} who`} onClick={() => onSelect(d.p.id)}>
            <g transform={d.tf || `scale(${d.dir} 1)`}>
              <Person look={d.p.appearance} eyesOpen={d.eyes} />
            </g>
            {many && d.p.id === selected && !d.tf && <path d="M-4-80h8l-4 6z" fill="#ffc933" stroke="#1a2145" stroke-width="1" />}
          </g>
        ))}
      </svg>
      <div class="hud">{hud}</div>
      {drawn.map((d) => <Bubble text={bubbles[d.p.id] ?? null} x={d.x} y={d.head} />)}
    </div>
  );
}

/** Little moving touches: Zzz, steam, water, hearts, music. Calm with reduced motion (CSS). */
function Effects({ life, drawn, running }: { life: LifeState; drawn: Drawn[]; running: boolean }) {
  if (!running) return null;
  const at = (id: string) => drawn.filter((d) => d.p.act === id && isThere(d.p) && d.p.waiting === 0);
  return (
    <g class="fx" aria-hidden="true">
      {drawn.filter((d) => isAsleep(d.p)).map((d) => (
        <g transform={`translate(${d.x + 6} ${d.head + 6})`} class="zzz">
          <text x="0" y="0">z</text><text x="6" y="-6">z</text><text x="12" y="-12">Z</text>
        </g>
      ))}
      {at('cook').length > 0 && (
        <g class="steam" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
          <path d="M60 198q-4-6 0-12t0-12" /><path d="M70 198q-4-6 0-12t0-12" /><path d="M80 198q-4-6 0-12t0-12" />
        </g>
      )}
      {at('shower').length > 0 && (
        <g class="rain" stroke="#46a39c" stroke-width="1.5" stroke-linecap="round">
          {[346, 354, 362, 370, 378].map((x, i) => <path d={`M${x} ${78 + (i % 2) * 6}v8`} />)}
        </g>
      )}
      {at('cuddle').length > 0 && (
        <g class="hearts" fill="#e24d8b">
          <path d="M266 196c-3-4-9-1-6 4l6 5 6-5c3-5-3-8-6-4z" /><path d="M282 186c-2-3-7-1-5 3l5 4 5-4c2-4-3-6-5-3z" />
        </g>
      )}
      {at('tavern').length > 0 && (
        <g class="notes" fill="#3d55c9" font-size="14" font-weight="800"><text x="236" y="296">♪</text><text x="290" y="288">♫</text></g>
      )}
      {life.relation?.grudge && drawn.length === 2 && (
        <g class="cloud" fill="#8b94bd" opacity=".85">
          {drawn.filter((d) => !isAsleep(d.p)).map((d) => <path d={`M${d.x - 8} ${d.head - 16}q0-6 6-6q2-5 8-3q6-1 6 5q5 1 4 6h-24z`} />)}
        </g>
      )}
    </g>
  );
}

function Bubble({ text, x, y }: { text: string | null; x: number; y: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = ref.current;
    const stage = b?.parentElement;
    if (!b || !stage || !text) return;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const w = b.offsetWidth / 2 + 6;
    b.style.left = `${Math.max(w, Math.min(W - w, (x / 400) * W))}px`;
    b.style.top = `${Math.max(b.offsetHeight + 4, (y / 356) * H)}px`;
  });
  return (
    <div ref={ref} class="bubble" hidden={!text} aria-hidden="true">
      {text}
    </div>
  );
}
