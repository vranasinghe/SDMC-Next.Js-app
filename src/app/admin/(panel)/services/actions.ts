'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { moveInOrder } from '@/server/admin/order';
import type { MoveDirection } from '@/server/admin/order';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import type { SaveResult } from '@/server/content/common';
import { createService, deleteCategory, reorderCategories, reorderServices, saveCategory, saveServiceDraft } from '@/server/content/services';

// Every action authenticates first; the repositories validate the payload (zod) and the version.

const ref = z.object({ id: z.string().min(1).max(40).nullable(), version: z.number().int().min(1).nullable() });
const direction = z.enum(['up', 'down']);

export async function saveServiceAction(id: string | null, version: number | null, draft: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  const r = ref.safeParse({ id, version });
  if (!r.success || (r.data.id && !r.data.version)) return { ok: false, message: 'The request was not valid. Reload the page and try again.' };
  const result = r.data.id
    ? await saveServiceDraft(db(), admin.actor, r.data.id, r.data.version!, draft)
    : await createService(db(), admin.actor, draft);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

export async function moveServiceAction(id: string, dir: MoveDirection): Promise<void> {
  const admin = await requireAdmin();
  if (!direction.safeParse(dir).success) return;
  const all = await db().service.findMany({ orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }], select: { id: true, status: true } });
  const order = moveInOrder(all.map((s) => ({ id: s.id, visible: s.status !== 'ARCHIVED' })), id, dir);
  if (order) await reorderServices(db(), admin.actor, order);
  revalidatePath('/admin/services');
}

// ------------------------------------------------------------------ categories (live records)

export async function saveCategoryAction(id: string | null, input: unknown): Promise<SaveResult> {
  const admin = await requireAdmin();
  if (id !== null && (typeof id !== 'string' || id.length > 40)) return { ok: false, message: 'The request was not valid.' };
  const result = await saveCategory(db(), admin.actor, id, input);
  if (result.ok) revalidatePath('/admin', 'layout');
  return result;
}

export async function moveCategoryAction(id: string, dir: MoveDirection): Promise<void> {
  const admin = await requireAdmin();
  if (!direction.safeParse(dir).success) return;
  const all = await db().serviceCategory.findMany({ orderBy: { displayOrder: 'asc' }, select: { id: true } });
  const order = moveInOrder(all.map((c) => ({ id: c.id, visible: true })), id, dir);
  if (order) await reorderCategories(db(), admin.actor, order);
  revalidatePath('/admin/services/categories');
}

export interface DeleteState { message: string | null }

/** Form action (useActionState): deletes a category, moving its services first when needed. */
export async function deleteCategoryAction(id: string, _prev: DeleteState, form: FormData): Promise<DeleteState> {
  const admin = await requireAdmin();
  const target = form.get('reassignTo');
  const reassignTo = typeof target === 'string' && target ? target.slice(0, 40) : null;
  const result = await deleteCategory(db(), admin.actor, String(id).slice(0, 40), reassignTo);
  if (!result.ok) return { message: result.message };
  revalidatePath('/admin', 'layout');
  redirect('/admin/services/categories?deleted=1');
}
