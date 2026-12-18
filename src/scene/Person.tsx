import type { Appearance } from '../content/types';

interface Props {
  look: Appearance;
  eyesOpen: boolean;
}

/** A person drawn around (0,0) = feet. Arms and legs have classes for animation. */
export function Person({ look, eyesOpen }: Props) {
  return (
    <>
      <g class="l1"><path d="M-6-22h5V-2h-5z" fill={look.pants} /><path d="M-6-3h8v3h-8z" fill="#111" /></g>
      <g class="l2"><path d="M1-22h5V-2H1z" fill={look.pants} opacity=".85" /><path d="M1-3h8v3H1z" fill="#111" /></g>
      <rect class="a2" x="5" y="-40" width="4.5" height="18" rx="2" fill={look.shirtShade} />
      {look.hair === 'long' && <path d="M-9-56q0-12 9.5-12t9.5 12v17q-2 2-4 0v-6h-11v6q-2 2-4 0z" fill={look.hairColor} />}
      <path d="M-7-38q0-4 4-4h6q4 0 4 4v17H-7z" fill={look.shirt} />
      <path d="M-7-38q0-4 4-4h0v21h-4z" fill={look.shirtShade} />
      <rect class="a1" x="-9" y="-40" width="4.5" height="18" rx="2" fill={look.shirt} opacity=".9" />
      <path d="M-2-46h5v6h-5z" fill={look.skin} opacity=".85" />
      <path d="M-7-57q0-7 7.5-7t7.5 7v5q0 8-7.5 8t-7.5-8z" fill={look.skin} />
      <path d="M-8-55q-1-12 9-12 9 0 8 9l-5-3q-5 2-8 1l-1 5z" fill={look.hairColor} />
      {look.beard
        ? <path d="M-4-48q5 2 11-1-1 6-6 6-4 0-5-5z" fill={look.hairColor} />
        : <path d="M0-48.5q2.5 1.6 5 0" fill="none" stroke="#7a3a2a" stroke-width="1" stroke-linecap="round" />}
      <g fill="#111" opacity={eyesOpen ? 1 : 0}>
        <circle cx="1" cy="-54" r="1" />
        <circle cx="5.5" cy="-54" r="1" />
      </g>
    </>
  );
}
