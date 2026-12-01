import type { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.ts';
import type { Tx } from '../db/client.ts';
import { fieldErrors } from './schemas.ts';

export type SaveResult =
  | { ok: true; id: string; version: number; hasUnpublishedChanges?: boolean }
  | { ok: false; message: string; errors?: Record<string, string>; conflict?: boolean };

export const CONFLICT_MESSAGE = 'Someone (or another browser tab) saved this item after you opened it. Reload the page to get the latest version; your unsaved changes are still in the form until you reload.';

export function invalid(error: z.ZodError): SaveResult {
  return { ok: false, message: 'Please correct the highlighted fields.', errors: fieldErrors(error) };
}

export const failure = (message: string, errors?: Record<string, string>): SaveResult => ({ ok: false, message, ...(errors ? { errors } : {}) });

/** Maps known Prisma errors to owner-friendly results; rethrows anything unexpected. */
export function prismaFailure(e: unknown, uniqueField = 'slug'): SaveResult {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2002') return failure('That value is already used by another item.', { [uniqueField]: 'is already used by another item; choose a different one' });
    if (e.code === 'P2025') return { ok: false, message: CONFLICT_MESSAGE, conflict: true };
    if (e.code === 'P2003') return failure('A selected category, service or image no longer exists. Reload the page and try again.');
  }
  throw e;
}

/** Next display order (appends to the end of a list). */
export async function nextOrder(max: Promise<{ _max: { displayOrder: number | null } }>): Promise<number> {
  return ((await max)._max.displayOrder ?? 0) + 1;
}

export async function mediaExists(tx: Tx, ids: ReadonlyArray<string | null>): Promise<boolean> {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))];
  if (!wanted.length) return true;
  return (await tx.mediaAsset.count({ where: { id: { in: wanted } } })) === wanted.length;
}

/** Has this entity ever been published? (its URL slug is then locked). */
export async function everPublished(tx: Tx, entityType: 'SERVICE' | 'ARTICLE' | 'INDUSTRY' | 'CONSULTANT' | 'FAQ', entityId: string): Promise<boolean> {
  return (await tx.contentRevision.count({ where: { entityType, entityId } })) > 0;
}

export const SLUG_LOCKED = 'The address (slug) cannot be changed after the first publication: existing links and search results would break.';
