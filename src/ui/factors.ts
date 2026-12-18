// Score factors and activity groups, in a fixed order. The order also
// fixes the colour slot (see styles.css), so a colour always means the same thing.

import { ACTION_GROUPS, actionById } from '../content';

/** Eight colour slots, never more: related parts share one. */
export const FACTORS = ['need', 'clock', 'future', 'effort', 'memory', 'body', 'people', 'mine'] as const;

const FOLD: Record<string, string> = {
  habit: 'memory', bored: 'memory',
  money: 'future', goal: 'future', ai: 'future', advice: 'future',
  temp: 'body',
  home: 'people',
  // Old number-returning brains report one 'brain' part: shown as "your code".
  brain: 'mine',
  // Parts the engine adds are grey.
  busy: 'rules', deal: 'rules', grudge: 'rules',
};

export function factorOf(part: string): string {
  return FOLD[part] ?? part;
}

export function groupOf(activity: string): (typeof ACTION_GROUPS)[number] {
  return activity === 'walking' ? 'move' : actionById(activity).group;
}

export { ACTION_GROUPS };
