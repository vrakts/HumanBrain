import type { Floor } from '../content/types';

/** Room rectangles and which floor / x-range each one covers (for night shading). */
export interface Room {
  x: number; y: number; w: number; h: number;
  floor: Floor; from: number; to: number;
  /** Outdoor rooms get a lighter night shade. */
  outdoor?: boolean;
}

export const ROOMS: readonly Room[] = [
  { x: 10, y: 54, w: 176, h: 96, floor: 0, from: 0, to: 186 },
  { x: 214, y: 54, w: 176, h: 96, floor: 0, from: 214, to: 400 },
  { x: 10, y: 156, w: 176, h: 96, floor: 1, from: 0, to: 186 },
  { x: 214, y: 156, w: 176, h: 96, floor: 1, from: 214, to: 400 },
  { x: 10, y: 258, w: 176, h: 92, floor: 2, from: 0, to: 186 },
  { x: 214, y: 258, w: 88, h: 92, floor: 2, from: 214, to: 302 },
  { x: 302, y: 258, w: 98, h: 98, floor: 2, from: 302, to: 400, outdoor: true },
];
