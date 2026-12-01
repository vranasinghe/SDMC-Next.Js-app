// Shared by the auth server (src/server/auth/auth.ts) and the proxy. No secrets here.

/** Cookies are named "sdmc.session_token" (development) / "__Secure-sdmc.session_token" (HTTPS). */
export const SESSION_COOKIE_PREFIX = 'sdmc';

/** Admin sessions expire after 8 hours; activity within the last hour extends them. */
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60;
