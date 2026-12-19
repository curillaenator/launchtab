import { useState, type MouseEvent } from 'react';

interface Point {
  x: number;
  y: number;
}

/** Меню одно, а открыть его можно кнопкой «⋯» или правой кнопкой мыши по всему элементу. */
export function useActionsMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [point, setPoint] = useState<Point | null>(null);

  return {
    isOpen,
    point,
    setIsOpen: (open: boolean) => {
      setIsOpen(open);
      if (open) setPoint(null);
    },
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      // Удержание пальца начинает перетаскивание, меню на сенсорном экране открывает кнопка
      if ((event.nativeEvent as PointerEvent).pointerType === 'touch') return;
      setPoint({ x: event.clientX, y: event.clientY });
      setIsOpen(true);
    },
  };
}
