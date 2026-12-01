// Approved icon set for owner-managed content. The public site ships a SUBSET of Bootstrap Icons
// (sdmc/src/assets/css/bootstrap-icons-subset.css), so an icon outside it would render as nothing.
// tests/unit/admin-content.test.ts verifies every entry exists in that stylesheet.

export const APPROVED_ICONS = [
  'bi-arrow-left-right', 'bi-arrow-repeat', 'bi-bank', 'bi-bar-chart', 'bi-bar-chart-line', 'bi-binoculars', 'bi-briefcase',
  'bi-building', 'bi-calculator', 'bi-calendar-check', 'bi-cash-stack', 'bi-chat-dots', 'bi-chat-left-dots', 'bi-chat-square-text',
  'bi-check2-circle', 'bi-check2-square', 'bi-clipboard-check', 'bi-clipboard-data', 'bi-compass', 'bi-diagram-3', 'bi-ear',
  'bi-easel', 'bi-exclamation-diamond', 'bi-file-earmark-bar-graph', 'bi-file-earmark-check', 'bi-file-earmark-richtext',
  'bi-file-earmark-spreadsheet', 'bi-file-earmark-text', 'bi-folder-check', 'bi-folder2-open', 'bi-gear', 'bi-gear-wide-connected',
  'bi-geo-alt', 'bi-graph-up', 'bi-graph-up-arrow', 'bi-house', 'bi-info-circle', 'bi-journal-bookmark', 'bi-journal-richtext',
  'bi-journal-text', 'bi-kanban', 'bi-lightbulb', 'bi-list-check', 'bi-list-task', 'bi-map', 'bi-megaphone', 'bi-mortarboard',
  'bi-pc-display', 'bi-people', 'bi-person-badge', 'bi-person-check', 'bi-receipt', 'bi-search', 'bi-shield-check', 'bi-shield-lock',
  'bi-shop', 'bi-shuffle', 'bi-signpost-2', 'bi-signpost-split', 'bi-speedometer2', 'bi-truck', 'bi-ui-checks',
] as const;

export type ApprovedIcon = (typeof APPROVED_ICONS)[number];

const SET: ReadonlySet<string> = new Set(APPROVED_ICONS);
export const isApprovedIcon = (v: string): v is ApprovedIcon => SET.has(v);

/** "bi-graph-up-arrow" → "Graph up arrow" (picker label). */
export const iconLabel = (icon: string) => icon.replace(/^bi-/, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
