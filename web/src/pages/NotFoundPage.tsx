import { Link } from 'react-router';
import { PANEL_CLASS } from '@/backgrounds/panel';
import { useDictionary } from '@/i18n/useDictionary';

export function NotFoundPage() {
  const t = useDictionary();

  return (
    <div className={PANEL_CLASS}>
      <h1 className='text-2xl font-semibold'>{t.notFound.title}</h1>
      <Link to='/' className='mt-2 inline-block underline underline-offset-4'>
        {t.notFound.home}
      </Link>
    </div>
  );
}
