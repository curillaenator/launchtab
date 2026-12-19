import type { CSSProperties } from 'react';
import { useIsDark } from '@/preferences/applyPreferences';
import { useImagesReady } from '../useImagesReady';
import day1 from './day1.avif';
import day2 from './day2.avif';
import day3 from './day3.avif';
import day4 from './day4.avif';
import night1 from './night1.avif';
import night2 from './night2.avif';
import night3 from './night3.avif';
import night4 from './night4.avif';

const IMAGES = {
  day: [day1, day2, day3, day4],
  night: [night1, night2, night3, night4],
};

/**
 * Слои от дальнего к ближнему. shift: сдвиг за мышью, drift: размах собственного движения, vw.
 * В сумме они должны быть меньше запаса картинки по краям, 12vw.
 */
const LAYERS = [
  { shift: 1, drift: 1, duration: 110 },
  { shift: 2.3, drift: 2, duration: 90 },
  { shift: 4.4, drift: 2.8, duration: 70 },
  { shift: 7.5, drift: 3.4, duration: 54 },
];

/** Днём облака освещает солнце, в тёмной теме луна. Цвета естественные и от темы интерфейса не зависят. */
export default function CloudsScene() {
  const time = useIsDark() ? 'night' : 'day';

  return (
    <div className='absolute inset-0 bg-[linear-gradient(#4f8fe0,#a9cdf5_60%,#e3effc)] dark:bg-[radial-gradient(100vmax_70vmax_at_18%_-6%,rgb(120_150_205/.45),rgb(120_150_205/.24)_35%,rgb(120_150_205/.07)_70%,transparent),linear-gradient(#070b18,#0f1a33_60%,#1b2a4a)]'>
      <Clouds key={time} images={IMAGES[time]} />
    </div>
  );
}

function Clouds({ images }: { images: string[] }) {
  const { isReady, imageProps } = useImagesReady(images.length);

  return (
    <div
      className='absolute inset-0 transition-opacity duration-500 data-loading:opacity-0 motion-reduce:transition-none'
      data-loading={isReady ? undefined : ''}
    >
      {LAYERS.map(({ shift, drift, duration }, index) => (
        <div
          key={shift}
          className='absolute -inset-[12%] will-change-[translate]'
          style={{ translate: `calc(var(--x, 0) * ${shift}vw) calc(var(--y, 0) * ${shift * 0.6}vh)` }}
        >
          <img
            src={images[index]}
            alt=''
            className='animate-drift size-full object-cover object-bottom motion-reduce:animate-none'
            style={{ '--drift': `${drift}vw`, animationDuration: `${duration}s` } as CSSProperties}
            {...imageProps}
          />
        </div>
      ))}
    </div>
  );
}
