'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { deleteMedia, listMedia, updateMediaAlt, uploadMedia } from '@/server/content/media';
import type { SaveResult } from '@/server/content/common';
import { mediaPath } from '@/server/storage/media-url';
import { storage } from '@/server/storage/driver';

// Every action authenticates first; uploads are decoded and re-encoded on the server.

export interface UploadState { message: string | null; errors?: Record<string, string> }

async function readUpload(form: FormData) {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return null;
  return { bytes: Buffer.from(await file.arrayBuffer()), filename: file.name };
}

/** Form action for the Media Library page. */
export async function uploadMediaAction(_prev: UploadState, form: FormData): Promise<UploadState> {
  const admin = await requireAdmin();
  const file = await readUpload(form);
  if (!file) return { message: 'Choose an image to upload.', errors: { file: 'Choose an image' } };
  const result = await uploadMedia(db(), storage(), admin.actor, file, form.get('altText'));
  if (!result.ok) return { message: result.message, ...(result.errors ? { errors: result.errors } : {}) };
  revalidatePath('/admin', 'layout');
  redirect(`/admin/media/${result.id}?${result.duplicate ? 'duplicate' : 'uploaded'}=1`);
}

export interface PickerItem { id: string; src: string; filename: string; altText: string; width: number; height: number }

const toItem = (m: { id: string; originalFilename: string; mimeType: string; altText: string; width: number; height: number }): PickerItem => ({
  id: m.id, src: `/${mediaPath(m)}`, filename: m.originalFilename, altText: m.altText, width: m.width, height: m.height,
});

/** Picker: one page of images. */
export async function pickerListAction(q: string, page: number): Promise<{ items: PickerItem[]; page: number; pages: number }> {
  await requireAdmin();
  const r = await listMedia(db(), { q: String(q ?? '').slice(0, 100).trim() || undefined, page: Number.isInteger(page) ? Math.min(Math.max(page, 1), 1000) : 1 });
  return { items: r.items.map(toItem), page: r.page, pages: r.pages };
}

/** Picker: upload and return the new (or identical existing) image. */
export async function pickerUploadAction(form: FormData): Promise<{ ok: true; item: PickerItem } | { ok: false; message: string }> {
  const admin = await requireAdmin();
  const file = await readUpload(form);
  if (!file) return { ok: false, message: 'Choose an image to upload.' };
  const result = await uploadMedia(db(), storage(), admin.actor, file, form.get('altText'));
  if (!result.ok) return { ok: false, message: result.message };
  const m = await db().mediaAsset.findUniqueOrThrow({ where: { id: result.id } });
  revalidatePath('/admin/media');
  return { ok: true, item: toItem(m) };
}

export async function saveAltAction(id: string, altText: string): Promise<SaveResult> {
  const admin = await requireAdmin();
  const result = await updateMediaAlt(db(), admin.actor, String(id).slice(0, 40), altText);
  if (result.ok) revalidatePath('/admin/media');
  return result;
}

export interface DeleteState { message: string | null }

export async function deleteMediaAction(id: string, _prev: DeleteState, form: FormData): Promise<DeleteState> {
  const admin = await requireAdmin();
  if (form.get('confirm') !== 'on') return { message: 'Tick the confirmation box first.' };
  const result = await deleteMedia(db(), storage(), admin.actor, String(id).slice(0, 40));
  if (!result.ok) return { message: result.message };
  revalidatePath('/admin', 'layout');
  redirect('/admin/media?deleted=1');
}
