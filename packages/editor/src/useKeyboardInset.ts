import { useEffect } from 'react';

/**
 * Высота экранной клавиатуры в --keyboard-inset. На iPhone клавиатура ложится поверх страницы, и без этого
 * панель у нижнего края оказалась бы под ней.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const { style } = document.documentElement;
    const update = () => {
      // При увеличении страницы пальцами видимая область тоже меньше, но клавиатуры нет
      const hidden = viewport.scale > 1.01 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      style.setProperty('--keyboard-inset', `${Math.max(0, Math.round(hidden))}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      style.removeProperty('--keyboard-inset');
    };
  }, []);
}
