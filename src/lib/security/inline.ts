// The only inline script and style values the site writes itself. Their SHA-256 hashes are allowed
// by the runtime CSP (src/proxy.ts); everything else inline needs the per-request nonce.

/** RevealBeforePaint (M8-D1): constant, data-free. */
export const REVEAL_SCRIPT = 'document.currentScript.previousElementSibling.hidden=false';

/** React serialises style={{ objectPosition: v }} as this attribute value. */
export const focalStyle = (focal: string) => `object-position:${focal}`;

/** Focal point of media-library photographs (one of the existing values). */
export const DEFAULT_FOCAL = '50% 50%';
