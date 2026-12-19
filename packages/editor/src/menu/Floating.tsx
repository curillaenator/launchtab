import { autoUpdate, computePosition, flip, hide, offset, shift, type Placement } from '@floating-ui/dom';
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';

interface FloatingProps {
  /** Прямоугольник блока или текста, рядом с которым стоит панель. */
  getRect: () => DOMRect | null;
  /** Элемент внутри текста: по нему отслеживается прокрутка. */
  contextElement: Element;
  placement: Placement;
  children: ReactNode;
}

// Шапка и панель форматирования сверху, панель форматирования телефона снизу
const PADDING = { top: 124, bottom: 72, left: 8, right: 8 };

/** Панель рядом с местом в тексте. Не выходит за экран и держится на виду у высоких блоков. */
export function Floating({ getRect, contextElement, placement, children }: FloatingProps) {
  const panel = useRef<HTMLDivElement>(null);

  const update = useEffectEvent(async () => {
    const element = panel.current;
    const rect = getRect();
    if (!element || !rect) return;
    const reference = { getBoundingClientRect: () => rect, contextElement };
    const { x, y, middlewareData } = await computePosition(reference, element, {
      placement,
      strategy: 'fixed',
      middleware: [offset(8), flip({ padding: PADDING }), shift({ padding: PADDING, crossAxis: true }), hide()],
    });
    Object.assign(element.style, {
      left: `${x}px`,
      top: `${y}px`,
      visibility: middlewareData.hide?.referenceHidden ? 'hidden' : 'visible',
    });
  });

  useEffect(() => {
    const reference = { getBoundingClientRect: () => contextElement.getBoundingClientRect(), contextElement };
    return autoUpdate(reference, panel.current!, () => void update());
  }, [contextElement]);

  // Правка текста сдвигает блок, но не вызывает прокрутку
  useEffect(() => void update());

  return (
    <div
      ref={panel}
      className='invisible fixed top-0 left-0 z-10 max-w-[calc(100vw-1rem)] overflow-x-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10'
    >
      {children}
    </div>
  );
}
