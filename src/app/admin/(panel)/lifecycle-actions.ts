'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { adapterFor } from '@/server/publishing/adapters';
import { archiveEntity, listRevisions, publishEntity, restoreRevision, unarchiveEntity, unpublishEntity } from '@/server/publishing/engine';
import type { OpResult } from '@/server/publishing/engine';

// Publish / unpublish / archive / restore for every content type. Each call authenticates on the
// server and validates its arguments; the engine re-validates the content and the version.

const input = z.object({
  type: z.enum(['SERVICE', 'INDUSTRY', 'CONSULTANT', 'ARTICLE', 'FAQ']),
  op: z.enum(['publish', 'unpublish', 'archive', 'unarchive']),
  id: z.string().min(1).max(40),
  version: z.number().int().min(1),
});

export type LifecycleOp = z.infer<typeof input>['op'];
export type LifecycleType = z.infer<typeof input>['type'];

const OPS = { publish: publishEntity, unpublish: unpublishEntity, archive: archiveEntity, unarchive: unarchiveEntity } as const;

export async function lifecycleAction(type: LifecycleType, op: LifecycleOp, id: string, version: number): Promise<OpResult> {
  const admin = await requireAdmin();
  const parsed = input.safeParse({ type, op, id, version });
  if (!parsed.success) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const p = parsed.data;
  const result = await OPS[p.op](db(), admin.actor, p.type, p.id, p.version);
  // Admin lists and the dashboard read the new state on the next navigation; the public website
  // renders per request, so it shows the change immediately.
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

export interface RevisionItem { id: string; number: number; note: string; createdAt: string; by: string; current: boolean }

const ref = z.object({ type: input.shape.type, id: z.string().min(1).max(40) });

/** The publication history of one item, newest first; `current` is the revision on the website. */
export async function revisionsAction(type: LifecycleType, id: string): Promise<RevisionItem[]> {
  await requireAdmin();
  const p = ref.safeParse({ type, id });
  if (!p.success) return [];
  const [rows, state] = await Promise.all([
    listRevisions(db(), p.data.type, p.data.id),
    db().$transaction((tx) => adapterFor(p.data.type).find(tx, p.data.id)),
  ]);
  const live = state?.status === 'PUBLISHED' ? state.publishedRevisionId : null;
  return rows.map((r) => ({ id: r.id, number: r.revisionNumber, note: r.note, createdAt: r.createdAt.toISOString(), by: r.createdBy?.name ?? 'System', current: r.id === live }));
}

/** Restores an older revision: it replaces the draft and is published again as a new revision. */
export async function restoreAction(type: LifecycleType, id: string, revisionId: string, version: number): Promise<OpResult> {
  const admin = await requireAdmin();
  const p = ref.extend({ revisionId: z.string().min(1).max(40), version: z.number().int().min(1) }).safeParse({ type, id, revisionId, version });
  if (!p.success) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const result = await restoreRevision(db(), admin.actor, p.data.type, p.data.id, p.data.revisionId, p.data.version);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}
