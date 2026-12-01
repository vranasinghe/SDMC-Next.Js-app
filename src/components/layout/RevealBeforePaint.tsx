import { REVEAL_SCRIPT } from '@/lib/security/inline';

/**
 * M8 fix M8-D1 (layout shift). Some controls are `hidden` in the HTML because they only work with
 * JavaScript (no-JS visitors must not see dead buttons). sdmc.js revealed them on DOMContentLoaded,
 * before the first paint; React hydrates after the first paint, so revealing them on hydration
 * pushed the content below down (measured: CLS 0.033 on /services, the static site has 0).
 *
 * Placed IMMEDIATELY after such an element, this constant one-line script reveals it while the HTML
 * is parsed, before anything below it is painted. Without JavaScript it never runs, so the no-JS
 * page is unchanged. The runtime CSP allows it by its fixed hash (src/lib/security/inline.ts,
 * src/proxy.ts). It never contains data, so it cannot inject anything.
 */
export function RevealBeforePaint() {
  return <script dangerouslySetInnerHTML={{ __html: REVEAL_SCRIPT }} />;
}
