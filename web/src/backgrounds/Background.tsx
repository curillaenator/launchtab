import { lazy, Suspense, type ComponentType } from 'react';
import { usePreferences, type BackgroundId } from '@/preferences/store';
import { useParallax } from './useParallax';

// Картинки и код фона загружаются, только когда он выбран
const SCENES: Record<BackgroundId, ComponentType> = {
  beach: lazy(() => import('./beach/BeachScene')),
  clouds: lazy(() => import('./clouds/CloudsScene')),
};

/** Анимированный фон под всей страницей. Слои сцены сдвигаются вслед за мышью. */
export function Background() {
  const background = usePreferences((state) => state.background);
  if (!background) return null;
  return <Scene key={background} id={background} />;
}

function Scene({ id }: { id: BackgroundId }) {
  const ref = useParallax();
  const Content = SCENES[id];

  return (
    <div
      ref={ref}
      aria-hidden
      data-testid='background'
      className='pointer-events-none fixed inset-0 -z-10 overflow-hidden'
    >
      <Suspense>
        <Content />
      </Suspense>
    </div>
  );
}
