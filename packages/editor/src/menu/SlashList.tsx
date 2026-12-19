import type { SuggestionProps } from '@tiptap/suggestion';
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useLabels } from '../context';
import type { InsertItem } from './insertItems';

export interface SlashListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

type SlashListProps = SuggestionProps<InsertItem, InsertItem> & { ref?: Ref<SlashListHandle> };

export function SlashList({ items, command, editor, ref }: SlashListProps) {
  const labels = useLabels();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const [knownItems, setKnownItems] = useState(items);
  if (knownItems !== items) {
    setKnownItems(items);
    setSelected(0);
  }

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ key }) => {
      if (items.length === 0) return false;
      if (key === 'ArrowDown') setSelected((selected + 1) % items.length);
      else if (key === 'ArrowUp') setSelected((selected + items.length - 1) % items.length);
      else if (key === 'Enter' || key === 'Tab') command(items[selected]!);
      else return false;
      return true;
    },
  }));

  // Фокус остаётся в тексте, поэтому выбранную строку экранному диктору называет сам редактор
  const optionId = items[selected] && `${id}-${items[selected].id}`;
  useEffect(() => {
    const { dom } = editor.view;
    if (optionId) dom.setAttribute('aria-activedescendant', optionId);
    // scrollIntoView сдвинул бы и страницу: в первый момент меню ещё не стоит на своём месте
    const option = document.getElementById(optionId ?? '');
    const menu = list.current;
    if (option && menu) {
      const bottom = option.offsetTop + option.offsetHeight;
      menu.scrollTop = Math.min(option.offsetTop, Math.max(menu.scrollTop, bottom - menu.clientHeight));
    }
    return () => dom.removeAttribute('aria-activedescendant');
  }, [editor, optionId]);

  return (
    <div
      ref={list}
      role='listbox'
      aria-label={labels.insert}
      className='relative max-h-72 w-64 overflow-y-auto rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10'
      onMouseDown={(event) => event.preventDefault()}
    >
      {items.map((item, index) => (
        <button
          key={item.id}
          id={`${id}-${item.id}`}
          type='button'
          role='option'
          tabIndex={-1}
          aria-selected={index === selected}
          className='flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left aria-selected:bg-accent aria-selected:text-accent-foreground pointer-coarse:min-h-10'
          onPointerMove={() => setSelected(index)}
          onClick={() => command(item)}
        >
          <item.Icon aria-hidden className='size-4 shrink-0' />
          {labels.insertItems[item.id]}
        </button>
      ))}
      {items.length === 0 && <p className='px-2 py-1.5 text-muted-foreground'>{labels.nothingFound}</p>}
    </div>
  );
}
