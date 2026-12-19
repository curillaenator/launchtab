import type { Note, Space } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { GlobeIcon, LockIcon, PlusIcon } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router';
import { useActionsMenu } from '@/components/useActionsMenu';
import { DragArea } from '@/drag/DragArea';
import { DRAG_ITEM_CLASS, useSortableItem } from '@/drag/hooks';
import { PANEL_CLASS } from '@/backgrounds/panel';
import { useDictionary } from '@/i18n/useDictionary';
import { createNote, moveNote } from './actions';
import { ownNotes, visibleNotes } from './data';
import { NoteMenu } from './NoteMenu';
import { SpaceSwitcher } from './SpaceSwitcher';
import { useNoteStates } from './sync/state';

const NOTE_LIST = 'notes';

interface NoteListProps {
  spaces: Space[];
  current: Space;
  notes: Note[];
}

/** Спейс и его заметки. Загружается отдельно, вместе с кодом перетаскивания. */
export default function NoteList({ spaces, current, notes }: NoteListProps) {
  const t = useDictionary().notes;
  const navigate = useNavigate();
  const shown = visibleNotes(spaces, notes, current.id);
  const create = () => createNote(current.id, (id) => navigate(`/notes/${id}`));

  return (
    <nav aria-label={t.list} className={`flex min-w-0 flex-col gap-2 ${PANEL_CLASS}`}>
      <SpaceSwitcher spaces={spaces} current={current} notes={ownNotes(notes, current.id)} />
      <Button variant='secondary' className='h-10 justify-start' onClick={create}>
        <PlusIcon aria-hidden />
        {t.newNote}
      </Button>
      {shown.length === 0 && <p className='px-2 py-4 text-sm text-muted-foreground'>{t.emptySpace}</p>}
      <DragArea onSort={(_, id, index) => moveNote(id, current.id, index)}>
        <ul className='flex flex-col gap-0.5'>
          {shown.map((note, index) => (
            <NoteItem
              key={note.id}
              note={note}
              index={index}
              count={shown.length}
              spaceId={current.id}
              spaces={spaces}
            />
          ))}
        </ul>
      </DragArea>
    </nav>
  );
}

interface NoteItemProps {
  note: Note;
  index: number;
  count: number;
  spaceId: string;
  spaces: Space[];
}

function NoteItem(props: NoteItemProps) {
  const { note, index } = props;
  const t = useDictionary().notes;
  const menu = useActionsMenu();
  const { ref, isDragging } = useSortableItem(NOTE_LIST, note.id, index);
  const title = useNoteStates((states) => states[note.id]?.title) ?? note.title;

  return (
    <li
      ref={ref}
      data-dragging={isDragging || undefined}
      className={`group/note relative rounded-lg bg-background ${DRAG_ITEM_CLASS}`}
      onContextMenu={menu.onContextMenu}
    >
      <NavLink
        to={`/notes/${note.id}`}
        draggable={false}
        title={title || t.untitled}
        className='flex h-10 items-center gap-2 rounded-lg pr-10 pl-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-secondary aria-[current=page]:font-medium'
      >
        <span className={`truncate ${title ? '' : 'text-muted-foreground'}`}>{title || t.untitled}</span>
        {note.isLocked && (
          <LockIcon role='img' aria-label={t.locked} className='size-3.5 shrink-0 text-muted-foreground' />
        )}
        {note.publishedAt && (
          <GlobeIcon role='img' aria-label={t.published} className='size-3.5 shrink-0 text-muted-foreground' />
        )}
      </NavLink>
      <NoteMenu
        {...props}
        menu={menu}
        className='absolute top-0 right-0 opacity-0 group-hover/note:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100'
      />
    </li>
  );
}
