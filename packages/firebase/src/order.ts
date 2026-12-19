import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

interface Ordered {
  id: string;
  order: string;
}

/** Порядок по коду символов, как в Firestore. localeCompare сортирует иначе. */
export function compareOrder(a: Ordered, b: Ordered): number {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1;
  return a.id < b.id ? -1 : 1;
}

/**
 * Значение order для места index в отсортированном списке. Перемещаемый элемент
 * из списка нужно убрать заранее.
 *
 * Если две вкладки браузера добавили элементы одновременно, их order может совпасть.
 * Между ними вставить нельзя, поэтому элемент встаёт сразу после всех совпавших.
 */
export function orderAt(sorted: Ordered[], index: number): string {
  const previous = sorted[index - 1]?.order ?? null;
  const next = sorted.slice(index).find((item) => previous === null || item.order > previous)?.order ?? null;
  return generateKeyBetween(previous, next);
}

/** Значения order для готового списка. */
export const ordersFor = (count: number) => generateNKeysBetween(null, null, count);
