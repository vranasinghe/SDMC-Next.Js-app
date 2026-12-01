import { ActivityAction, ContentType } from '../../generated/prisma/enums.ts';
import type { Db } from '../db/client.ts';

// The full Activity Log: newest first, filtered by action, content type and a date range.
// Dates are calendar days in Sri Lanka time (UTC+05:30, no daylight saving).

export const ACTIVITY_PAGE_SIZE = 50;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface ActivityFilters { action?: ActivityAction; type?: ContentType; from?: string; to?: string; page: number }

function one(v: string | string[] | undefined): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function day(v: string | undefined): string | undefined {
  if (!v || !DAY.test(v)) return undefined;
  return Number.isNaN(Date.parse(`${v}T00:00:00+05:30`)) ? undefined : v;
}

/** Reads filters from the query string; anything unknown is ignored rather than trusted. */
export function parseActivityFilters(sp: Record<string, string | string[] | undefined>): ActivityFilters {
  const action = one(sp.action);
  const type = one(sp.type);
  const page = Number.parseInt(one(sp.page) ?? '1', 10);
  let from = day(one(sp.from));
  let to = day(one(sp.to));
  if (from && to && from > to) [from, to] = [to, from];
  return {
    action: action && action in ActivityAction ? (action as ActivityAction) : undefined,
    type: type && type in ContentType ? (type as ContentType) : undefined,
    from,
    to,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}

export async function listActivity(database: Db, f: ActivityFilters) {
  const createdAt: { gte?: Date; lt?: Date } = {};
  if (f.from) createdAt.gte = new Date(`${f.from}T00:00:00+05:30`);
  if (f.to) createdAt.lt = new Date(new Date(`${f.to}T00:00:00+05:30`).getTime() + 86_400_000);
  const where = {
    ...(f.action ? { action: f.action } : {}),
    ...(f.type ? { entityType: f.type } : {}),
    ...(f.from || f.to ? { createdAt } : {}),
  };
  const total = await database.activityLog.count({ where });
  const pages = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
  const page = Math.min(f.page, pages);
  const items = await database.activityLog.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * ACTIVITY_PAGE_SIZE,
    take: ACTIVITY_PAGE_SIZE,
    select: { id: true, action: true, entityType: true, entityLabel: true, summary: true, actorName: true, createdAt: true },
  });
  return { items, total, page, pages };
}
