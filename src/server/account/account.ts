import { ActivityAction, ContentType } from '../../generated/prisma/enums.ts';
import type { Actor } from '../audit/activity.ts';
import { logActivity } from '../audit/activity.ts';
import type { Db } from '../db/client.ts';

// My Account: the Owner's own profile and sessions. The e-mail address is the sign-in identity and
// is changed only with the provisioning command; the password is changed through Better Auth.

export const NAME_MAX = 80;

export function nameProblem(name: string): string | null {
  if (!name) return 'Enter your name.';
  if (name.length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`;
  if (/[\u0000-\u001f\u007f<>]/.test(name)) return 'The name contains characters that are not allowed.';
  return null;
}

export type ProfileResult = { ok: true; name: string } | { ok: false; message: string };

export async function updateProfileName(database: Db, actor: Actor & { id: string }, rawName: string): Promise<ProfileResult> {
  const name = rawName.replace(/\s+/g, ' ').trim();
  const problem = nameProblem(name);
  if (problem) return { ok: false, message: problem };
  return database.$transaction(async (tx) => {
    const before = await tx.adminUser.findUnique({ where: { id: actor.id }, select: { name: true } });
    if (!before) return { ok: false as const, message: 'Your account could not be found.' };
    if (before.name === name) return { ok: true as const, name };
    await tx.adminUser.update({ where: { id: actor.id }, data: { name } });
    await logActivity(tx, { id: actor.id, name }, { action: ActivityAction.PROFILE_UPDATE, entityType: ContentType.ACCOUNT, entityId: actor.id, entityLabel: name, summary: 'Changed the display name' });
    return { ok: true as const, name };
  });
}

export interface SessionInfo { id: string; current: boolean; device: string; ipAddress: string | null; createdAt: Date; lastActive: Date; expiresAt: Date }

/** A short, human description of a user-agent string ("Edge on Windows"). Nothing is stored. */
export function describeDevice(ua: string | null): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  return os ? `${browser} on ${os}` : browser;
}

/** Signed-in sessions of this account that have not expired, the current one first. Tokens are never read. */
export async function listSessions(database: Db, userId: string, currentId: string, now = new Date()): Promise<SessionInfo[]> {
  const rows = await database.adminSession.findMany({
    where: { userId, expiresAt: { gt: now } },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, userAgent: true, ipAddress: true, createdAt: true, updatedAt: true, expiresAt: true },
  });
  return rows
    .map((r) => ({ id: r.id, current: r.id === currentId, device: describeDevice(r.userAgent), ipAddress: r.ipAddress, createdAt: r.createdAt, lastActive: r.updatedAt, expiresAt: r.expiresAt }))
    .sort((a, b) => Number(b.current) - Number(a.current));
}

/** Signs out every other session of this account. Returns how many were ended. */
export async function revokeOtherSessions(database: Db, actor: Actor & { id: string }, currentId: string): Promise<number> {
  return database.$transaction(async (tx) => {
    const { count } = await tx.adminSession.deleteMany({ where: { userId: actor.id, id: { not: currentId } } });
    if (count > 0) await logActivity(tx, actor, { action: ActivityAction.LOGOUT, entityType: ContentType.ACCOUNT, entityId: actor.id, entityLabel: actor.name, summary: count === 1 ? 'Signed out 1 other session' : `Signed out ${count} other sessions` });
    return count;
  });
}
