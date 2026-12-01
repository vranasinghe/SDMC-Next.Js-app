'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * false while rendering on the server and during hydration, true afterwards. Lets islands render
 * the static site's no-JS markup first (identical server/client HTML, no hydration mismatch) and
 * switch to their enhanced state once JavaScript runs — the moment sdmc.js ran on DOMContentLoaded.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
