import type { Link } from '@launchtab/firebase';
import { getDomain } from './address';

/** Постоянный оттенок для строки: у одного домена он всегда один и тот же. */
function getHue(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash % 360;
}

export function LinkIcon({ link }: { link: Pick<Link, 'title' | 'url' | 'iconUrl'> }) {
  const hue = getHue(getDomain(link.url) ?? link.url);
  // Первый видимый символ: эмодзи может состоять из нескольких кодов
  const [first] = new Intl.Segmenter().segment(link.title.trim());

  return (
    <span
      aria-hidden
      className='flex size-12 shrink-0 items-center justify-center rounded-xl text-xl font-semibold uppercase'
      style={{ background: `oklch(0.9 0.06 ${hue})`, color: `oklch(0.4 0.12 ${hue})` }}
    >
      {first?.segment ?? '?'}
    </span>
  );
}
