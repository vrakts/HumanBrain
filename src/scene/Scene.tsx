// The live scene. Reads engine state and draws it; positions are interpolated
// between the last two game minutes so movement looks smooth at any speed.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { actionById, profileById } from '../content';
import type { LifeState, Point } from '../engine/state';
import { isThere } from '../engine/life';
import { Building } from './Building';
import { Person } from './Person';
import { ROOMS } from './rooms';
import { daylight, orb, skyColor } from './sky';

export interface SceneProps {
  life: LifeState;
  /** Where they were before the last steps, and how far (0..1) towards now. */
  from: Point;
  progress: number;
  running: boolean;
  bubble: string | null;
  label: string;
}

const STARS: [number, number, number][] = [[40, 14, 1.2], [110, 26, 1], [170, 10, 1.3], [250, 22, 1], [330, 12, 1.3], [375, 30, 1]];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function Scene({ life, from, progress, running, bubble, label }: SceneProps) {
  const hour = (life.minute / 60) % 24 + progress / 60;
  const day = daylight(hour);
  const sky = skyColor(hour);
  const o = orb(hour);

  const a = life.act ? actionById(life.act) : null;
  const there = isThere(life);
  const asleep = there && !!a?.night;
  const pose = there && a ? a.pose : 'stand';

  // Interpolated position, unless the jump is a teleport (load, new life).
  const far = Math.abs(from.x - life.pos.x) + Math.abs(from.y - life.pos.y) > 120;
  const px = far ? life.pos.x : lerp(from.x, life.pos.x, progress);
  const py = far ? life.pos.y : lerp(from.y, life.pos.y, progress);

  let x = px;
  let y = py;
  let tf = '';
  if (pose === 'lie') { tf = 'rotate(-90) translate(0 2)'; x = 95; y = 118; }
  else if (pose === 'sofa') y = 242;
  else if (pose === 'sit') y = 144;
  const next = life.path[0];
  const dir = next && next.x < life.pos.x ? -1 : 1;
  const walking = !there && !!next && running;
  const anim = walking ? 'walk' : there && running && a?.anim ? a.anim : '';
  const screen = there && a?.screen ? a.screen : '#4d5894';
  const look = profileById(life.profile).appearance;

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
        <rect x="188" width="24" height="60" y={py - 58} fill="#c9d2f3" opacity=".55" />
        <g fill="#0d1230">
          {ROOMS.map((r) => {
            const inside = r.floor === life.pos.floor && px >= r.from && px <= r.to && !asleep;
            return <rect x={r.x} y={r.y} width={r.w} height={r.h} opacity={inside ? 0 : (1 - day) * (r.outdoor ? 0.3 : 0.58)} />;
          })}
        </g>
        <g transform={`translate(${x} ${y})`} class={anim}>
          <g transform={tf || `scale(${dir} 1)`}>
            <Person look={look} eyesOpen={!(asleep || (there && a?.id === 'nap'))} />
          </g>
        </g>
      </svg>
      <Bubble text={bubble} x={x} y={y - (pose === 'lie' ? 24 : 70)} />
    </div>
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
