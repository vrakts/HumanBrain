export * from './types';
export { ACTIONS } from './actions';
export { DILEMMAS, EVENTS } from './dilemmas';
export { NEEDS, PLACES, ECONOMY, RULES, PROFILES } from './world';
export { RHYTHMS } from './rhythms';

import { ACTIONS } from './actions';
import { PROFILES } from './world';
import type { ActionDef, ProfileDef } from './types';

const byId = new Map(ACTIONS.map((a) => [a.id, a]));

export function actionById(id: string): ActionDef {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown action: ${id}`);
  return a;
}

export function profileById(id: string): ProfileDef {
  const p = PROFILES.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown profile: ${id}`);
  return p;
}
