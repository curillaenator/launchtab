import { useState, type CSSProperties } from 'react';
import beach from './beach.webp';
import ocean from './ocean.webp';
import palm from './palm.webp';
import sky from './sky.webp';

/**
 * Слои от дальнего к ближнему. Чем меньше rate, тем сильнее слой сдвигается за мышью.
 * Масштаб прячет края картинки при сдвиге.
 */
const LAYERS = [
  { src: sky, rate: 30, offset: 0, scale: 1.04 },
  { src: ocean, rate: 18, offset: -20, scale: 1.06 },
  { src: palm, rate: 10, offset: -48, scale: 1.1 },
  { src: beach, rate: 6, offset: -64, scale: 1.17 },
];

const shift = (rate: number): CSSProperties => ({
  translate: `calc(var(--x, 0) * ${50 / rate}vw) calc(var(--y, 0) * ${50 / rate}vh)`,
});

export default function BeachScene() {
  const [loaded, setLoaded] = useState(0);
  // Пальма не должна появиться раньше неба
  const isReady = loaded >= LAYERS.length;

  return (
    <div
      // Сцена 16:9 закрывает окно любых пропорций, запас высоты прячет нижний край песка.
      // На узком экране виден левый край с пальмой, на очень широком нижний с морем
      className='absolute top-[calc((100lvh+90px-var(--width)*9/16)*0.6)] left-[calc((100vw-var(--width))*0.2)] aspect-video w-(--width) -translate-y-8 transition-opacity duration-500 data-loading:opacity-0 motion-reduce:transition-none'
      style={{ '--width': 'max(100vw, (100lvh + 90px) * 16 / 9)' } as CSSProperties}
      data-loading={isReady ? undefined : ''}
    >
      {LAYERS.map(({ src, rate, offset, scale }) => (
        <div key={src} className='absolute inset-0 will-change-[translate]' style={shift(rate)}>
          <img
            src={src}
            alt=''
            className='size-full'
            style={{ transform: `translateY(${offset}px) scale(${scale})` }}
            // Недоступная картинка не должна прятать остальные
            onLoad={() => setLoaded((count) => count + 1)}
            onError={() => setLoaded((count) => count + 1)}
          />
        </div>
      ))}
      {/* Полдень слепит рядом с тёмными карточками */}
      <div className='absolute -inset-1/4 hidden bg-black/40 dark:block' />
    </div>
  );
}
