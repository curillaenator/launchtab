import type { Note, Space } from '@launchtab/firebase';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@launchtab/ui/components/dropdown-menu';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  FolderInputIcon,
  GlobeIcon,
  LockIcon,
  LockOpenIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { ActionsMenu } from '@/components/ActionsMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NameDialog } from '@/components/NameDialog';
import type { useActionsMenu } from '@/components/useActionsMenu';
import { useDictionary } from '@/i18n/useDictionary';
import { deleteNote, MAX_NOTE_TITLE, moveNote, renameNote, requireNetwork, setNoteLocked, shiftNote } from './actions';
import { PublishDialog } from './PublishDialog';
import { useNoteStates } from './sync/state';

interface NoteMenuProps {
  note: Note;
  /** Место в списке спейса, на экране которого видна заметка. */
  index: number;
  count: number;
  spaceId: string;
  spaces: Space[];
  menu: ReturnType<typeof useActionsMenu>;
  className?: string;
}

/** Меню заметки в списке и на её странице. */
export function NoteMenu({ note, index, count, spaceId, spaces, menu, className }: NoteMenuProps) {
  const { common, notes: t } = useDictionary();
  const [dialog, setDialog] = useState<'rename' | 'publish' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const unsavedTitle = useNoteStates((states) => states[note.id]?.title);
  const title = (unsavedTitle ?? note.title) || t.untitled;
  const otherSpaces = spaces.filter((space) => space.id !== spaceId);

  return (
    <>
      <ActionsMenu menu={menu} label={t.noteMenu(title)} className={className}>
        {!note.isLocked && (
          <DropdownMenuItem onClick={() => setDialog('rename')}>
            <PencilIcon aria-hidden />
            {t.rename}
          </DropdownMenuItem>
        )}
        {otherSpaces.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInputIcon aria-hidden />
              {t.moveToSpace}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className='max-w-60'>
              {otherSpaces.map((space) => (
                <DropdownMenuItem key={space.id} onClick={() => moveNote(note.id, space.id)}>
                  <span className='truncate'>{space.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuItem disabled={index === 0} onClick={() => shiftNote(note, spaceId, -1)}>
          <ArrowUpIcon aria-hidden />
          {t.moveUp}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === count - 1} onClick={() => shiftNote(note, spaceId, 1)}>
          <ArrowDownIcon aria-hidden />
          {t.moveDown}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setNoteLocked(note.id, !note.isLocked)}>
          {note.isLocked ? <LockOpenIcon aria-hidden /> : <LockIcon aria-hidden />}
          {note.isLocked ? t.unlock : t.lock}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setDialog('publish')}>
          <GlobeIcon aria-hidden />
          {note.publishedAt ? t.publicationMenu : t.publishMenu}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant='destructive' onClick={() => requireNetwork() && setDialog('delete')}>
          <Trash2Icon aria-hidden />
          {t.delete}
        </DropdownMenuItem>
      </ActionsMenu>
      {dialog === 'rename' && (
        <NameDialog
          title={t.renameNote}
          submitLabel={common.save}
          initialName={unsavedTitle ?? note.title}
          maxLength={MAX_NOTE_TITLE}
          onSubmit={(name) => renameNote(note, name)}
          onClose={close}
        />
      )}
      {dialog === 'publish' && <PublishDialog note={note} onClose={close} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={t.deleteNoteTitle(title)}
          description={note.publishedAt ? t.deletePublishedText : t.deleteNoteText}
          confirmLabel={t.delete}
          onConfirm={() => deleteNote(note.id)}
          onClose={close}
        />
      )}
    </>
  );
}
