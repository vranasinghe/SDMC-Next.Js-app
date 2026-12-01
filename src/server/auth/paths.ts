// Pure helpers shared by the sign-in action and its tests (no database, no Next.js imports).

/** Only same-site admin paths are accepted as the post-sign-in destination (no open redirect). */
export function safeAdminPath(next: unknown): string {
  if (typeof next !== 'string') return '/admin';
  if (!/^\/admin(?:[/?#]|$)/.test(next) || next.startsWith('//') || next.includes('\\') || /^\/admin\/login(?:[/?#]|$)/.test(next)) return '/admin';
  return next;
}
