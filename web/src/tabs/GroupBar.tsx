import type { LinkGroup } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { DropdownMenuItem, DropdownMenuSeparator } from '@launchtab/ui/components/dropdown-menu';
import { ArrowLeftIcon, ArrowRightIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ActionsMenu } from '@/components/ActionsMenu';
import { useActionsMenu } from '@/components/useActionsMenu';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NameDialog } from '@/components/NameDialog';
import { DRAG_ITEM_CLASS, useDropInto, useSortableItem } from '@/drag/hooks';
import { useDictionary } from '@/i18n/useDictionary';
import { createGroup, deleteGroup, moveGroup, renameGroup, selectGroup } from './actions';
import { GROUP_LIST, LINK_LIST } from './constants';

export const MAX_GROUP_NAME = 40;

interface GroupBarProps {
  groups: LinkGroup[];
  selected: LinkGroup;
  linkCount: number;
}

export function GroupBar({ groups, selected, linkCount }: GroupBarProps) {
  const t = useDictionary().tabs;
  const [isCreating, setIsCreating] = useState(false);

  return (
    <nav aria-label={t.groups} className='-mx-4 overflow-x-auto px-4 md:-mx-6 md:px-6'>
      <ul className='scene:rounded-xl scene:bg-background scene:px-1 flex w-max items-center gap-1 py-1'>
        {groups.map((group, index) => (
          <GroupTab
            key={group.id}
            group={group}
            index={index}
            count={groups.length}
            linkCount={group.id === selected.id ? linkCount : null}
          />
        ))}
        <li>
          <Button
            variant='ghost'
            size='icon'
            className='size-10'
            aria-label={t.addGroup}
            title={t.addGroup}
            onClick={() => setIsCreating(true)}
          >
            <PlusIcon aria-hidden />
          </Button>
        </li>
      </ul>
      {isCreating && <CreateGroupDialog onClose={() => setIsCreating(false)} />}
    </nav>
  );
}

export function CreateGroupDialog({ onClose }: { onClose: () => void }) {
  const t = useDictionary().tabs;
  return (
    <NameDialog
      title={t.addGroup}
      submitLabel={t.createGroup}
      maxLength={MAX_GROUP_NAME}
      onSubmit={createGroup}
      onClose={onClose}
    />
  );
}

interface GroupTabProps {
  group: LinkGroup;
  index: number;
  count: number;
  /** Число ссылок у выбранной группы, у остальных null. */
  linkCount: number | null;
}

function GroupTab({ group, index, count, linkCount }: GroupTabProps) {
  const { common, tabs: t } = useDictionary();
  const menu = useActionsMenu();
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
  const item = useRef<HTMLLIElement>(null);
  const { ref: sortRef, isDragging } = useSortableItem(GROUP_LIST, group.id, index);
  const { ref: dropRef, isDropTarget } = useDropInto(LINK_LIST, group.id);
  const isSelected = linkCount !== null;

  useEffect(() => {
    if (isSelected) item.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [isSelected, index]);

  return (
    <li
      ref={(element) => {
        item.current = element;
        sortRef(element);
        dropRef(element);
      }}
      data-dragging={isDragging || undefined}
      data-drop-target={(isDropTarget && !isSelected) || undefined}
      className={`flex scroll-mx-4 items-center rounded-lg has-aria-[current=true]:bg-secondary has-aria-[current=true]:text-secondary-foreground data-dragging:bg-secondary data-drop-target:bg-primary data-drop-target:text-primary-foreground ${DRAG_ITEM_CLASS}`}
      onContextMenu={isSelected ? menu.onContextMenu : undefined}
    >
      <Button
        variant='ghost'
        className='h-10 px-3'
        aria-current={isSelected || undefined}
        onClick={() => selectGroup(group.id)}
      >
        {group.name}
      </Button>
      {isSelected && (
        <ActionsMenu menu={menu} label={t.groupMenu(group.name)}>
          <DropdownMenuItem onClick={() => setDialog('rename')}>
            <PencilIcon aria-hidden />
            {t.rename}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === 0} onClick={() => moveGroup(group.id, index - 1)}>
            <ArrowLeftIcon aria-hidden />
            {t.moveLeft}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === count - 1} onClick={() => moveGroup(group.id, index + 1)}>
            <ArrowRightIcon aria-hidden />
            {t.moveRight}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant='destructive' onClick={() => setDialog('delete')}>
            <Trash2Icon aria-hidden />
            {t.delete}
          </DropdownMenuItem>
        </ActionsMenu>
      )}
      {dialog === 'rename' && (
        <NameDialog
          title={t.renameGroup}
          submitLabel={common.save}
          initialName={group.name}
          maxLength={MAX_GROUP_NAME}
          onSubmit={(name) => renameGroup(group.id, name)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={t.deleteGroupTitle(group.name)}
          description={t.deleteGroupText(linkCount ?? 0)}
          confirmLabel={t.delete}
          onConfirm={() => deleteGroup(group.id)}
          onClose={() => setDialog(null)}
        />
      )}
    </li>
  );
}
