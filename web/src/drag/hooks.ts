import { pointerIntersection } from '@dnd-kit/collision';
import { useDroppable } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';

/** Элемент списка, который можно переставить. ref ставится на весь элемент, data-no-drag на кнопки внутри него. */
export function useSortableItem(list: string, id: string, index: number) {
  const { ref, isDragging } = useSortable({
    id: `${list}:${id}`,
    index,
    group: list,
    type: list,
    accept: list,
    data: { id },
    // Решает указатель, а не размер карточки: она шире кнопок и задевала бы соседние
    collisionDetector: pointerIntersection,
  });
  return { ref, isDragging };
}

/** Цель, в которую можно бросить элемент списка list. */
export function useDropInto(list: string, id: string) {
  const { ref, isDropTarget } = useDroppable({
    id: `into:${id}`,
    accept: list,
    data: { into: id },
    collisionDetector: pointerIntersection,
  });
  return { ref, isDropTarget };
}

/** Классы перетаскиваемого элемента: удержание пальца не должно выделять текст и открывать меню браузера. */
export const DRAG_ITEM_CLASS =
  'select-none [-webkit-touch-callout:none] data-dragging:z-20 data-dragging:cursor-grabbing data-dragging:opacity-60 data-dragging:shadow-lg';
