import { Button } from '@launchtab/ui/components/button';
import { Input } from '@launchtab/ui/components/input';
import { ToggleGroup, ToggleGroupItem } from '@launchtab/ui/components/toggle-group';
import { useId, useState } from 'react';
import { Field } from '@/components/Field';
import { useDictionary } from '@/i18n/useDictionary';
import { getLogoQuery, ICON_MODES, searchLogos, type IconChoice, type IconMode, type Logo } from './icons';

interface IconFieldProps {
  choice: IconChoice;
  /** Адрес ссылки: по нему предлагается запрос для поиска. */
  address: string;
  error: string | null;
  onChange: (choice: IconChoice) => void;
}

export function IconField({ choice, address, error, onChange }: IconFieldProps) {
  const t = useDictionary().tabs;
  const labelId = useId();

  return (
    <div className='flex flex-col gap-2'>
      <span id={labelId} className='text-sm leading-none font-medium'>
        {t.icon}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        variant='outline'
        className='grid w-full grid-cols-3'
        value={[choice.mode]}
        onValueChange={([mode]) => mode && onChange({ ...choice, mode: mode as IconMode })}
      >
        {ICON_MODES.map((mode) => (
          <ToggleGroupItem key={mode} value={mode} className='h-10 aria-pressed:border-primary'>
            {t.iconModes[mode]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {choice.mode === 'logo' && (
        <LogoSearch
          initialQuery={getLogoQuery(address)}
          selected={choice.logoUrl}
          onSelect={(logoUrl) => onChange({ ...choice, logoUrl })}
        />
      )}
      {choice.mode === 'custom' && (
        <Field
          label={t.iconAddress}
          hint={t.iconAddressHint}
          error={error}
          value={choice.customUrl}
          inputMode='url'
          autoCapitalize='none'
          autoComplete='off'
          spellCheck={false}
          onChange={(event) => onChange({ ...choice, customUrl: event.target.value })}
        />
      )}
    </div>
  );
}

interface LogoSearchProps {
  initialQuery: string;
  selected: string;
  onSelect: (url: string) => void;
}

function LogoSearch({ initialQuery, selected, onSelect }: LogoSearchProps) {
  const t = useDictionary().tabs;
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<Logo[] | 'loading' | 'error' | null>(null);

  async function search() {
    if (!query.trim() || result === 'loading') return;
    setResult('loading');
    setResult(await searchLogos(query.trim()).catch(() => 'error' as const));
  }

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex gap-2'>
        <Input
          id={id}
          type='search'
          className='h-10'
          aria-label={t.logoQuery}
          placeholder={t.logoQueryHint}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter здесь ищет, а не сохраняет всю форму
            if (event.key !== 'Enter') return;
            event.preventDefault();
            void search();
          }}
        />
        <Button variant='outline' className='h-10' disabled={result === 'loading'} onClick={search}>
          {t.searchLogo}
        </Button>
      </div>
      <p role='status' className='text-sm text-muted-foreground empty:hidden'>
        {result === 'loading' && t.searching}
        {result === 'error' && t.logoError}
        {Array.isArray(result) && result.length === 0 && t.logoNotFound}
      </p>
      {Array.isArray(result) && result.length > 0 && (
        <ul className='grid max-h-40 grid-cols-6 gap-2 overflow-y-auto p-1'>
          {result.map(({ name, url }) => (
            <li key={url}>
              <button
                type='button'
                aria-label={name}
                aria-pressed={url === selected}
                title={name}
                className='flex aspect-square w-full items-center justify-center rounded-lg bg-white p-2 ring-1 ring-black/10 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-3 aria-pressed:ring-primary'
                onClick={() => onSelect(url)}
              >
                <img src={url} alt='' referrerPolicy='no-referrer' className='size-full object-contain' />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
