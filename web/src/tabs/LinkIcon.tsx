import type { Link } from '@launchtab/firebase';
import { useState } from 'react';
import { getDomain } from './address';
import { getFaviconUrl, MISSING_FAVICON_SIZE } from './icons';

type IconLink = Pick<Link, 'title' | 'url' | 'iconUrl'>;

/** Постоянный оттенок для строки: у одного домена он всегда один и тот же. */
function getHue(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash % 360;
}

/** Выбранная иконка, если она не загрузилась, значок сайта, затем буква. */
export function LinkIcon({ link }: { link: IconLink }) {
  const favicon = getFaviconUrl(link.url);
  const sources = [link.iconUrl, favicon].filter((source) => source !== null);
  // Новый адрес начинает перебор заново
  return <IconImage key={sources.join(' ')} sources={sources} favicon={favicon} link={link} />;
}

function IconImage({ sources, favicon, link }: { sources: string[]; favicon: string | null; link: IconLink }) {
  const [failed, setFailed] = useState(0);
  const source = sources[failed];
  const next = () => setFailed(failed + 1);
  if (!source) return <LetterIcon link={link} />;

  return (
    // Подложка светлая во всех темах: многие логотипы чёрные
    <span className='flex size-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 ring-1 ring-black/5'>
      <img
        key={source}
        src={source}
        alt=''
        draggable={false}
        referrerPolicy='no-referrer'
        className='size-full object-contain'
        onError={next}
        onLoad={({ currentTarget }) => {
          if (source === favicon && currentTarget.naturalWidth <= MISSING_FAVICON_SIZE) next();
        }}
      />
    </span>
  );
}

function LetterIcon({ link }: { link: IconLink }) {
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
