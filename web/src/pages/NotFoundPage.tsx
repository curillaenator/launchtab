import { Link } from 'react-router';
import { useDictionary } from '@/i18n/useDictionary';

export function NotFoundPage() {
  const t = useDictionary();

  return (
    <>
      <h1 className='text-2xl font-semibold'>{t.notFound.title}</h1>
      <Link to='/' className='mt-2 inline-block underline underline-offset-4'>
        {t.notFound.home}
      </Link>
    </>
  );
}
