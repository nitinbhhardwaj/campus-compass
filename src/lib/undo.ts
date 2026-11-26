/**
 * Pure functions for managing immediate deletions and undo restorations.
 */

export interface UndoAction<T> {
  item: T;
  message: string;
  deletedAt: number;
}

export function createUndoAction<T>(
  item: T,
  message: string,
  now: number = Date.now()
): UndoAction<T> {
  return {
    item,
    message,
    deletedAt: now,
  };
}

export function isUndoExpired(
  action: { deletedAt: number },
  now: number,
  timeoutMs = 6000
): boolean {
  return now - action.deletedAt > timeoutMs;
}

export function removeItemFromList<T extends { id: string }>(
  list: T[],
  id: string
): { remaining: T[]; removed: T | null } {
  const index = list.findIndex((item) => item.id === id);
  if (index === -1) {
    return { remaining: list, removed: null };
  }
  const removed = list[index];
  const remaining = [...list.slice(0, index), ...list.slice(index + 1)];
  return { remaining, removed };
}

export function restoreItemToList<T extends { id: string }>(
  list: T[],
  item: T
): T[] {
  // If item is already in list, do not duplicate
  if (list.some((existing) => existing.id === item.id)) {
    return list;
  }
  return [item, ...list];
}
