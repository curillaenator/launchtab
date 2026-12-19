import { Button } from '@launchtab/ui/components/button';
import { useState } from 'react';
import { useDictionary } from '@/i18n/useDictionary';

interface RecoveryCodeProps {
  code: string;
  onDone: () => void;
}

export function RecoveryCode({ code, onDone }: RecoveryCodeProps) {
  const t = useDictionary().vault;
  const [isCopied, setIsCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(code);
    setIsCopied(true);
  }

  return (
    <>
      <p className='rounded-lg bg-muted p-3 text-center font-mono text-base break-words select-all'>{code}</p>
      <Button variant='outline' className='h-10' onClick={copy}>
        {isCopied ? t.copied : t.copy}
      </Button>
      <label className='flex min-h-10 items-center gap-3'>
        <input
          type='checkbox'
          className='size-5 accent-primary'
          checked={isSaved}
          onChange={(event) => setIsSaved(event.target.checked)}
        />
        {t.codeSaved}
      </label>
      <Button className='h-10' disabled={!isSaved} onClick={onDone}>
        {t.done}
      </Button>
    </>
  );
}
