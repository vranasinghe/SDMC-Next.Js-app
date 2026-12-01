// URL rules for owner-entered links (article references and inline links).

/** https:// URLs with a host, no credentials. */
export function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\//i.test(value) || /\s/.test(value)) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname.includes('.') && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** Site-relative path: one leading slash (not protocol-relative //), safe characters only. */
export function isSitePath(value: string): boolean {
  return /^\/(?!\/)[A-Za-z0-9\-._~/%#?=&]*$/.test(value) && !value.includes('\\');
}

/** Links allowed inside article text: https:// or a site path. Never javascript:, data:, etc. */
export function isSafeHref(value: string): boolean {
  return isHttpsUrl(value) || isSitePath(value);
}
