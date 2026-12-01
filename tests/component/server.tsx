import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';

/**
 * The server-rendered (pre-hydration / no-JavaScript) HTML of a component, parsed into a detached
 * element. Client islands render their enhanced state when mounted with RTL's render(); assertions
 * about what visitors without JavaScript receive must use this instead (M7_REPORT §5).
 */
export function renderServer(element: ReactElement): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = renderToString(element);
  return root;
}
