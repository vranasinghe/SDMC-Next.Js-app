import type { Db } from '../db/client.ts';
import { fieldErrors } from '../content/schemas.ts';
import { adapterFor } from './adapters.ts';
import type { PublishableType } from './adapters.ts';
import type { PreviewOverride } from './public-content.ts';

// Admin preview: the SAVED draft of one item, validated exactly like a publication, so the preview
// shows what publishing would show. Nothing is written.

export type PreviewResult =
  | { ok: true; override: PreviewOverride; noun: string }
  | { ok: false; noun: string; errors: Record<string, string> }
  | null;

const ORDER: Record<PublishableType, (db: Db, id: string) => Promise<{ displayOrder: number } | null>> = {
  SERVICE: (db, id) => db.service.findUnique({ where: { id }, select: { displayOrder: true } }),
  INDUSTRY: (db, id) => db.industry.findUnique({ where: { id }, select: { displayOrder: true } }),
  CONSULTANT: (db, id) => db.consultant.findUnique({ where: { id }, select: { displayOrder: true } }),
  FAQ: (db, id) => db.faq.findUnique({ where: { id }, select: { displayOrder: true } }),
  ARTICLE: async (db, id) => ((await db.article.count({ where: { id } })) ? { displayOrder: 0 } : null),
};

export async function buildPreview(database: Db, type: PublishableType, id: string): Promise<PreviewResult> {
  const adapter = adapterFor(type);
  const order = await ORDER[type](database, id);
  if (!order) return null;
  const raw = await database.$transaction((tx) => adapter.buildSnapshot(tx, id));
  const parsed = adapter.schema.safeParse(raw);
  if (!parsed.success) return { ok: false, noun: adapter.noun, errors: fieldErrors(parsed.error) };
  return { ok: true, noun: adapter.noun, override: { type, id, snapshot: parsed.data, displayOrder: order.displayOrder } };
}
