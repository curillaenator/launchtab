import { useEffect, useRef } from 'react';

/** За это время, мс, слои проходят две трети пути до мыши. Одинаково при любой частоте экрана. */
const EASING_TIME = 110;
const SETTLED = 0.0005;

/**
 * Пишет положение мыши в --x и --y элемента: от -1 до 1, в центре окна 0.
 * Слои двигает CSS, поэтому React на движение мыши ничего не перерисовывает.
 * Касание сцену не двигает, с настройкой «меньше движения» она неподвижна.
 */
export function useParallax() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    let last = 0;

    function step(now: number) {
      // Время первого кадра бывает раньше самого события
      const easing = 1 - Math.exp(-Math.max(0, now - last) / EASING_TIME);
      last = now;
      const [dx, dy] = [target.x - current.x, target.y - current.y];
      const isSettled = Math.abs(dx) < SETTLED && Math.abs(dy) < SETTLED;
      current.x += isSettled ? dx : dx * easing;
      current.y += isSettled ? dy : dy * easing;
      ref.current?.style.setProperty('--x', current.x.toFixed(4));
      ref.current?.style.setProperty('--y', current.y.toFixed(4));
      frame = isSettled ? 0 : requestAnimationFrame(step);
    }
    function moveTo(x: number, y: number) {
      Object.assign(target, { x, y });
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
      moveTo((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    }
    const onMotionChange = () => reducedMotion.matches && moveTo(0, 0);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    reducedMotion.addEventListener('change', onMotionChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointerMove);
      reducedMotion.removeEventListener('change', onMotionChange);
    };
  }, []);

  return ref;
}
