import { Accessibility, PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom';
import { DragDropProvider } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';
import type { ReactNode } from 'react';

// Библиотека ещё версии 0.x, поэтому вся работа с ней собрана в папке drag

const NO_DRAG = '[data-no-drag]';
const MOUSE_DISTANCE = 8;
const TOUCH_DELAY = 250;
const TOUCH_TOLERANCE = 8;

const pointerSensor = PointerSensor.configure({
  // Мышь должна сдвинуться, палец задержаться: нажатие открывает ссылку, а движение пальца прокручивает страницу
  activationConstraints: (event) =>
    event.pointerType === 'touch'
      ? [new PointerActivationConstraints.Delay({ value: TOUCH_DELAY, tolerance: TOUCH_TOLERANCE })]
      : [new PointerActivationConstraints.Distance({ value: MOUSE_DISTANCE })],
  // Обычно ссылки и кнопки перетаскивать нельзя, а здесь они и есть перетаскиваемые элементы
  preventActivation: (event) => event.target instanceof Element && event.target.closest(NO_DRAG) !== null,
});

interface DragAreaProps {
  children: ReactNode;
  /** Элемент переставлен внутри своего списка. index: место среди остальных. */
  onSort: (list: string, id: string, index: number) => void;
  /** Элемент брошен на цель из useDropInto. */
  onDropInto?: (id: string, targetId: string) => void;
}

export function DragArea({ children, onSort, onDropInto }: DragAreaProps) {
  return (
    <DragDropProvider
      // Без датчика клавиатуры: Enter открывает ссылку, а переставить элемент можно через меню
      sensors={[pointerSensor]}
      // Accessibility делает каждый элемент лишней остановкой для Tab и говорит только по-английски
      plugins={(defaults) => defaults.filter((plugin) => plugin !== Accessibility)}
      onDragEnd={({ canceled, operation: { source, target } }) => {
        if (canceled || !isSortable(source)) return;
        const { id } = source.data;
        if (target?.data.into) onDropInto?.(id, target.data.into);
        else if (source.index !== source.initialIndex) onSort(String(source.group), id, source.index);
      }}
    >
      {children}
    </DragDropProvider>
  );
}
