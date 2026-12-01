// Moving one record up or down a manually ordered list. Archived records keep their place but are
// skipped, so a move always swaps two records the owner can see in the default list.

export type MoveDirection = 'up' | 'down';

/**
 * Returns the full id order after moving `id` one visible step, or null when it cannot move
 * (unknown id, or already first/last among the visible records).
 */
export function moveInOrder(all: ReadonlyArray<{ id: string; visible: boolean }>, id: string, direction: MoveDirection): string[] | null {
  const ids = all.map((r) => r.id);
  const from = ids.indexOf(id);
  if (from < 0 || !all[from]!.visible) return null;
  const step = direction === 'up' ? -1 : 1;
  let to = from + step;
  while (to >= 0 && to < all.length && !all[to]!.visible) to += step;
  if (to < 0 || to >= all.length) return null;
  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  return ids;
}
