export * from './types';
export { ACTIONS } from './actions';
export { DILEMMAS, EVENTS } from './dilemmas';
export { NEEDS, PLACES, ECONOMY, RULES, PROFILES, RELATIONS, BOND, AGREEMENTS, CLIMATE } from './world';
export { RHYTHMS } from './rhythms';
export { SKILLS, CAREER, CAREER_RULES, GOALS, DEBT, ITEMS } from './progress';
export { AI, DEVICES, type DeviceId } from './ai';

import { ACTIONS } from './actions';
import { PROFILES, RELATIONS } from './world';
import type { ActionDef, ProfileDef, RelationDef, RelationKind } from './types';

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

export function relationByKind(kind: RelationKind): RelationDef {
  const r = RELATIONS.find((x) => x.kind === kind);
  if (!r) throw new Error(`Unknown relation: ${kind}`);
  return r;
}
