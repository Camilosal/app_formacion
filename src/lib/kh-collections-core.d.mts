export const FAVORITES_COLLECTION_SLUG: 'favoritos';
export const FAVORITES_COLLECTION_NAME: 'Favoritos';

export function normalizeCollectionName(rawName: string): string;
export function slugifyCollectionName(rawName: string): string;
export function validateCollectionName(rawName: string):
  | { ok: true; nombre: string; slug: string }
  | { ok: false; error: string };
export function validateCollectionOwnership(collection: Record<string, any> | null | undefined, subjectKey: string | null | undefined): boolean;
export function serializeUserCollection(collection: Record<string, any>): Record<string, any>;
