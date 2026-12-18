import type { OrderStructure, OrderStructureId } from './types';

/**
 * Structure of an Order — rulebook p. 13.
 * Defined in code (not content.json) so a stale cached data file can never
 * remove the picker or its step filtering.
 */
export const ORDER_STRUCTURES: OrderStructure[] = [
  {
    id: 'basic-basic',
    title: 'Basic Short + Basic Short',
    summary: 'Declare two Basic Short Skills in order — each one is Move, Discover or Idle.',
    firstGroup: 'Basic Short Skills',
    secondGroup: 'Basic Short Skills',
    steps: ['activation', 'aro1', 'second', 'aro2', 'resolution'],
    page: 13,
  },
  {
    id: 'basic-short',
    title: 'Basic Short + Short',
    summary: 'Declare one Basic Short Skill, then one Short Skill (for example Move + BS Attack).',
    firstGroup: 'Basic Short Skills',
    secondGroup: 'Short Skills',
    steps: ['activation', 'aro1', 'second', 'aro2', 'resolution'],
    page: 13,
  },
  {
    id: 'long',
    title: 'Long Skill',
    summary: 'One Long Skill activates the Trooper and uses the whole Order. No second Skill, no second ARO check.',
    firstGroup: 'Long Skills',
    secondGroup: null,
    steps: ['activation', 'aro1', 'resolution'],
    page: 13,
  },
];

export function orderStructure(id: OrderStructureId | string | null | undefined): OrderStructure | null {
  return ORDER_STRUCTURES.find((s) => s.id === id) ?? null;
}
