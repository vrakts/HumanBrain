import { createContext } from 'preact';
import { useContext, useEffect, useReducer } from 'preact/hooks';
import type { Game } from './game';

export const GameContext = createContext<Game | null>(null);

/** The game, re-rendering the caller whenever panels should refresh. */
export function useGame(): Game {
  const g = useContext(GameContext)!;
  const [, bump] = useReducer((n: number, _: number) => n + 1, 0);
  useEffect(() => g.onChange(() => bump(0)), [g]);
  return g;
}

/** Re-renders every animation frame (for the scene). */
export function useFrame(): Game {
  const g = useContext(GameContext)!;
  const [, bump] = useReducer((n: number, _: number) => n + 1, 0);
  useEffect(() => g.onFrame(() => bump(0)), [g]);
  useEffect(() => g.onChange(() => bump(0)), [g]);
  return g;
}
