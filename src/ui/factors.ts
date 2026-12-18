// Score factors and activity groups, in a fixed order. The order also
// fixes the colour slot (see styles.css), so a colour always means the same thing.

import { ACTION_GROUPS, actionById } from '../content';

export const FACTORS = ['need', 'clock', 'money', 'effort', 'habit', 'bored', 'body', 'mine'] as const;

/** Old number-returning brains report one 'brain' part: shown as "your code". */
export function factorOf(part: string): string {
  if (part === 'brain') return 'mine';
  return part;
}

export function groupOf(activity: string): (typeof ACTION_GROUPS)[number] {
  return activity === 'walking' ? 'move' : actionById(activity).group;
}

export { ACTION_GROUPS };
