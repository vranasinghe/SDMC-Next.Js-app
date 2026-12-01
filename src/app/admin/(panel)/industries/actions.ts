'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { moveInOrder } from '@/server/admin/order';
import type { MoveDirection } from '@/server/admin/order';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import type { SaveResult } from '@/server/content/common';
import { createIndustry, reorderIndustries, saveIndustryDraft } from '@/server/content/industries';

// Every action authenticates first; the repository validates the payload (zod) and the version.

const ref = z.object({ id: z.string().min(1).max(40).nullable(), version: z.number().int().min(1).nullable() });

export async function saveIndustryAction(id: string | null, version: number | null, draft: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  const r = ref.safeParse({ id, version });
  if (!r.success || (r.data.id && !r.data.version)) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const result = r.data.id
    ? await saveIndustryDraft(db(), admin.actor, r.data.id, r.data.version!, draft)
    : await createIndustry(db(), admin.actor, draft);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

export async function moveIndustryAction(id: string, dir: MoveDirection): Promise<void> {
  const admin = await requireAdmin();
  if (!z.enum(['up', 'down']).safeParse(dir).success) return;
  const all = await db().industry.findMany({ orderBy: { displayOrder: 'asc' }, select: { id: true, status: true } });
  const order = moveInOrder(all.map((i) => ({ id: i.id, visible: i.status !== 'ARCHIVED' })), id, dir);
  if (order) await reorderIndustries(db(), admin.actor, order);
  revalidatePath('/admin/industries');
}
