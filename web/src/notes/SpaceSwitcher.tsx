import type { Note, Space } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@launchtab/ui/components/dropdown-menu';
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { ActionsMenu } from '@/components/ActionsMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NameDialog } from '@/components/NameDialog';
import { useActionsMenu } from '@/components/useActionsMenu';
import { useDictionary } from '@/i18n/useDictionary';
import { createSpace, deleteSpace, moveSpace, renameSpace, requireNetwork, selectSpace } from './actions';

const MAX_SPACE_NAME = 64;

export function CreateSpaceDialog({ onClose }: { onClose: () => void }) {
  const t = useDictionary().notes;
  return (
    <NameDialog
      title={t.newSpace}
      submitLabel={t.createSpace}
      maxLength={MAX_SPACE_NAME}
      onSubmit={createSpace}
      onClose={onClose}
    />
  );
}

interface SpaceSwitcherProps {
  spaces: Space[];
  current: Space;
  /** Заметки выбранного спейса. */
  notes: Note[];
}

/** Выбор спейса и действия с выбранным. */
export function SpaceSwitcher({ spaces, current, notes }: SpaceSwitcherProps) {
  const { common, notes: t } = useDictionary();
  const menu = useActionsMenu();
  const [dialog, setDialog] = useState<'create' | 'rename' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const index = spaces.findIndex((space) => space.id === current.id);

  return (
    <div className='flex min-w-0 items-center gap-1'>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant='outline'
              className='h-10 min-w-0 flex-1 justify-between'
              aria-label={`${t.space}: ${current.name}`}
            />
          }
        >
          <span className='truncate'>{current.name}</span>
          <ChevronsUpDownIcon aria-hidden className='text-muted-foreground' />
        </DropdownMenuTrigger>
        <DropdownMenuContent className='min-w-56'>
          <DropdownMenuRadioGroup value={current.id} onValueChange={selectSpace}>
            {spaces.map((space) => (
              <DropdownMenuRadioItem key={space.id} value={space.id} closeOnClick>
                <span className='truncate'>{space.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setDialog('create')}>
            <PlusIcon aria-hidden />
            {t.newSpace}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ActionsMenu menu={menu} label={t.spaceMenu(current.name)}>
        <DropdownMenuItem onClick={() => setDialog('rename')}>
          <PencilIcon aria-hidden />
          {t.rename}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === 0} onClick={() => moveSpace(current.id, index - 1)}>
          <ArrowUpIcon aria-hidden />
          {t.moveUp}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === spaces.length - 1} onClick={() => moveSpace(current.id, index + 1)}>
          <ArrowDownIcon aria-hidden />
          {t.moveDown}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant='destructive' onClick={() => requireNetwork() && setDialog('delete')}>
          <Trash2Icon aria-hidden />
          {t.delete}
        </DropdownMenuItem>
      </ActionsMenu>
      {dialog === 'create' && <CreateSpaceDialog onClose={close} />}
      {dialog === 'rename' && (
        <NameDialog
          title={t.renameSpace}
          submitLabel={common.save}
          initialName={current.name}
          maxLength={MAX_SPACE_NAME}
          onSubmit={(name) => renameSpace(current.id, name)}
          onClose={close}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={t.deleteSpaceTitle(current.name)}
          description={t.deleteSpaceText(notes.length, notes.filter((note) => note.publishedAt).length)}
          confirmLabel={t.delete}
          onConfirm={() => deleteSpace(current.id)}
          onClose={close}
        />
      )}
    </div>
  );
}
