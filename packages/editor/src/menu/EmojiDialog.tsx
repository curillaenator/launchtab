import { Input } from '@launchtab/ui/components/input';
import { useEffect, useState } from 'react';
import { useLabels } from '../context';
import type { EditorLanguage } from '../labels';
import { EditorDialog, type DialogProps } from './EditorDialog';
import { loadEmojis, type Emoji } from './emojis';

/** Вставляет обычный символ: его находит поиск, и он копируется вместе с текстом. */
export function EmojiDialog({ editor, onClose, language }: DialogProps & { language: EditorLanguage }) {
  const labels = useLabels().emoji;
  const [emojis, setEmojis] = useState<Emoji[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    loadEmojis(language).then(setEmojis, () => setHasError(true));
  }, [language]);

  const search = query.trim().toLowerCase();
  const found = emojis?.filter(({ words }) => words.includes(search)) ?? [];
  const groups = [...new Set(found.map(({ group }) => group))];

  return (
    <EditorDialog editor={editor} title={labels.title} onClose={onClose}>
      {(close) => (
        <>
          <Input
            className='h-10'
            type='search'
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className='-mx-1 h-72 overflow-y-auto p-1' aria-busy={!emojis && !hasError}>
            {groups.map((group) => (
              <div
                key={group}
                className='grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] border-b py-1 [contain-intrinsic-size:auto_20rem] [content-visibility:auto] last:border-0'
              >
                {found
                  .filter((emoji) => emoji.group === group)
                  .map(({ symbol, label }) => (
                    <button
                      key={symbol}
                      type='button'
                      aria-label={label}
                      title={label}
                      className='size-10 rounded-lg text-2xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50'
                      onClick={() => {
                        editor.commands.insertContent(symbol);
                        close();
                      }}
                    >
                      {symbol}
                    </button>
                  ))}
              </div>
            ))}
            {!emojis && !hasError && <p className='p-2 text-muted-foreground'>{labels.loading}</p>}
            {hasError && (
              <p role='alert' className='p-2 text-destructive'>
                {labels.error}
              </p>
            )}
            {emojis && groups.length === 0 && <NothingFound />}
          </div>
        </>
      )}
    </EditorDialog>
  );
}

const NothingFound = () => <p className='p-2 text-muted-foreground'>{useLabels().nothingFound}</p>;
