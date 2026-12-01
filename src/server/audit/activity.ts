import type { ActivityAction, ContentType } from '../../generated/prisma/enums.ts';
import type { Tx } from '../db/client.ts';

// Append-only audit trail. Summaries name WHAT changed (field names, titles), never secrets,
// passwords, tokens or full content. The table rejects UPDATE/DELETE at database level.

export interface Actor {
  readonly id: string | null;
  readonly name: string;
}

export const SYSTEM_ACTOR: Actor = { id: null, name: 'System' };

export interface ActivityInput {
  action: ActivityAction;
  entityType?: ContentType | null;
  entityId?: string | null;
  entityLabel?: string | null;
  summary: string;
}

export async function logActivity(tx: Tx, actor: Actor, input: ActivityInput): Promise<void> {
  await tx.activityLog.create({
    data: {
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      entityLabel: input.entityLabel?.slice(0, 200) ?? null,
      summary: input.summary.slice(0, 500),
      actorId: actor.id,
      actorName: actor.name.slice(0, 120),
    },
  });
}

/** "Updated title, summary and 2 more fields" from the keys that differ (values are never logged). */
export function changeSummary(before: Record<string, unknown>, after: Record<string, unknown>, labels: Record<string, string> = {}): string {
  const changed = Object.keys(after).filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null)).map((k) => labels[k] ?? humanise(k));
  if (changed.length === 0) return 'Saved without changes';
  const shown = changed.slice(0, 4);
  const rest = changed.length - shown.length;
  return `Changed ${shown.join(', ')}${rest > 0 ? ` and ${rest} more field${rest === 1 ? '' : 's'}` : ''}`;
}

const humanise = (key: string) => key.replace(/Id$/, '').replace(/([A-Z])/g, ' $1').toLowerCase().trim();
