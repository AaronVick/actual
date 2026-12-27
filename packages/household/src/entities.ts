import type { EntityId } from './types';

export const ENTITIES: {
  id: EntityId;
  name: string;
  accent: string;
  kind: 'personal' | 'business';
}[] = [
  {
    id: 'personal',
    name: 'Personal',
    accent: '#3d7a6a',
    kind: 'personal',
  },
  {
    id: 'aaronvick',
    name: 'AaronVick',
    accent: '#3d5a80',
    kind: 'business',
  },
];

export function isEntityId(value: string): value is EntityId {
  return value === 'personal' || value === 'aaronvick';
}

export function entityById(id: EntityId) {
  const entity = ENTITIES.find(item => item.id === id);
  if (!entity) {
    throw new Error(`Unknown entity: ${id}`);
  }
  return entity;
}
