// The client address used for sign-in rate limiting.
//
// Any client can send X-Forwarded-For, so only the header the hosting platform itself sets may be
// trusted. SDMC_CLIENT_IP_HEADER names it (e.g. "cf-connecting-ip", "x-real-ip"). Without it, the
// LAST X-Forwarded-For entry is used: the one appended by the proxy directly in front of the app,
// which a client cannot forge. The per-account limit does not depend on this value at all.

export function clientIp(headers: Headers): string | null {
  const configured = process.env.SDMC_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (configured) return headers.get(configured)?.trim() || null;
  const forwarded = headers.get('x-forwarded-for');
  if (!forwarded) return null;
  const last = forwarded.split(',').map((s) => s.trim()).filter(Boolean).at(-1);
  return last ?? null;
}
