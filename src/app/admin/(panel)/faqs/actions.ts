'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { moveInOrder } from '@/server/admin/order';
import type { MoveDirection } from '@/server/admin/order';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import type { SaveResult } from '@/server/content/common';
import { createFaq, reorderFaqs, saveFaqDraft } from '@/server/content/faqs';

// Every action authenticates first; the repository validates the payload (zod) and the version.

const ref = z.object({ id: z.string().min(1).max(40).nullable(), version: z.number().int().min(1).nullable() });

export async function saveFaqAction(id: string | null, version: number | null, draft: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  const r = ref.safeParse({ id, version });
  if (!r.success || (r.data.id && !r.data.version)) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const result = r.data.id
    ? await saveFaqDraft(db(), admin.actor, r.data.id, r.data.version!, draft)
    : await createFaq(db(), admin.actor, draft);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

/** Moves an FAQ within its own group (general, or one service). */
export async function moveFaqAction(id: string, dir: MoveDirection): Promise<void> {
  const admin = await requireAdmin();
  if (!z.enum(['up', 'down']).safeParse(dir).success || typeof id !== 'string' || id.length > 40) return;
  const faq = await db().faq.findUnique({ where: { id }, select: { serviceId: true } });
  if (!faq) return;
  const group = await db().faq.findMany({ where: { serviceId: faq.serviceId }, orderBy: { displayOrder: 'asc' }, select: { id: true, status: true } });
  const order = moveInOrder(group.map((f) => ({ id: f.id, visible: f.status !== 'ARCHIVED' })), id, dir);
  if (order) await reorderFaqs(db(), admin.actor, order);
  revalidatePath('/admin/faqs');
}
