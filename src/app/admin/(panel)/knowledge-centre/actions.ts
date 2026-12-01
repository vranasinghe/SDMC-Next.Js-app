'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { moveInOrder } from '@/server/admin/order';
import type { MoveDirection } from '@/server/admin/order';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { createArticle, deleteArticleCategory, reorderArticleCategories, saveArticleCategory, saveArticleDraft } from '@/server/content/articles';
import type { SaveResult } from '@/server/content/common';

// Every action authenticates first; the repositories validate the payload (zod) and the version.

const ref = z.object({ id: z.string().min(1).max(40).nullable(), version: z.number().int().min(1).nullable() });

export async function saveArticleAction(id: string | null, version: number | null, draft: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  const r = ref.safeParse({ id, version });
  if (!r.success || (r.data.id && !r.data.version)) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const result = r.data.id
    ? await saveArticleDraft(db(), admin.actor, r.data.id, r.data.version!, draft)
    : await createArticle(db(), admin.actor, draft);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

// ------------------------------------------------------------------ categories (live records)

export async function saveArticleCategoryAction(id: string | null, input: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  if (id !== null && (typeof id !== 'string' || id.length > 40)) return { ok: false, message: 'The request was not valid.' };
  const result = await saveArticleCategory(db(), admin.actor, id, input);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

export async function moveArticleCategoryAction(id: string, dir: MoveDirection): Promise<void> {
  const admin = await requireAdmin();
  if (!z.enum(['up', 'down']).safeParse(dir).success) return;
  const all = await db().articleCategory.findMany({ orderBy: { displayOrder: 'asc' }, select: { id: true } });
  const order = moveInOrder(all.map((c) => ({ id: c.id, visible: true })), id, dir);
  if (order) await reorderArticleCategories(db(), admin.actor, order);
  revalidatePath('/admin/knowledge-centre/categories');
}

export interface DeleteState { message: string | null }

/** Form action (useActionState): deletes an unused category. */
export async function deleteArticleCategoryAction(id: string, _prev: DeleteState, form: FormData): Promise<DeleteState> {
  const admin = await requireAdmin();
  if (form.get('confirm') !== 'on') return { message: 'Tick the confirmation box first.' };
  const result = await deleteArticleCategory(db(), admin.actor, String(id).slice(0, 40));
  if (!result.ok) return { message: result.message };
  revalidatePath('/admin', 'layout');
  redirect('/admin/knowledge-centre/categories?deleted=1');
}
