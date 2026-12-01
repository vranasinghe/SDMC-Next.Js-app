// Field-key helpers shared by the editors (pure; unit-tested).

/** Publication errors use snapshot names ("image.alt"); editors use draft names ("imageAlt"). */
export function draftKey(key: string): string {
  const m = /^(image|portrait|featuredImage)(?:\.(alt|mediaId))?$/.exec(key);
  if (m) return m[2] === 'alt' ? `${m[1]}Alt` : `${m[1]}MediaId`;
  return key === '_media' ? '_form' : key;
}

const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/Ids?$/, '').trim().toLowerCase();

/** "scope.2.title" → "Scope, item 3 title" — so every summary line names its field. */
export function errorLabel(key: string, labels: Readonly<Record<string, string>> = {}): string {
  const [root = '', index, sub] = key.split('.');
  const h = humanize(root);
  const base = labels[root] ?? (h.charAt(0).toUpperCase() + h.slice(1));
  const item = index !== undefined && /^\d+$/.test(index) ? `, item ${Number(index) + 1}` : '';
  return `${base}${item}${sub ? ` ${humanize(sub)}` : ''}`;
}
