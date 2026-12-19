import type { Link, LinkGroup } from '@launchtab/firebase';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@launchtab/ui/components/dropdown-menu';
import { ArrowLeftIcon, ArrowRightIcon, ExternalLinkIcon, FolderInputIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { Link as RouterLink } from 'react-router';
import { ActionsMenu } from '@/components/ActionsMenu';
import { useActionsMenu } from '@/components/useActionsMenu';
import { DRAG_ITEM_CLASS, useSortableItem } from '@/drag/hooks';
import { useDictionary } from '@/i18n/useDictionary';
import { deleteLink, moveLink, shiftLink } from './actions';
import { LINK_LIST } from './constants';
import { isInternal } from './address';
import { LinkIcon } from './LinkIcon';

export const CARD_CLASS =
  'flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border bg-card px-2 text-card-foreground';

/** Содержимое карточки: общее для сетки и образца в форме. */
export function CardFace({ link }: { link: Pick<Link, 'title' | 'url' | 'iconUrl'> }) {
  return (
    <>
      <LinkIcon link={link} />
      <span className='w-full truncate text-center text-sm'>{link.title}</span>
    </>
  );
}

interface LinkCardProps {
  link: Link;
  index: number;
  count: number;
  groupId: string;
  groups: LinkGroup[];
  onEdit: () => void;
}

export function LinkCard({ link, index, count, groupId, groups, onEdit }: LinkCardProps) {
  const t = useDictionary().tabs;
  const menu = useActionsMenu();
  const { ref, isDragging } = useSortableItem(LINK_LIST, link.id, index);
  const otherGroups = groups.filter((group) => group.id !== groupId);
  const linkProps = {
    title: link.title,
    draggable: false,
    className: `${CARD_CLASS} outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`,
  };

  return (
    <li
      ref={ref}
      data-dragging={isDragging || undefined}
      className={`group/card relative rounded-xl ${DRAG_ITEM_CLASS}`}
      onContextMenu={menu.onContextMenu}
    >
      {isInternal(link.url) ? (
        <RouterLink to={link.url} {...linkProps}>
          <CardFace link={link} />
        </RouterLink>
      ) : (
        <a href={link.url} {...linkProps}>
          <CardFace link={link} />
        </a>
      )}
      <ActionsMenu
        menu={menu}
        label={t.linkMenu(link.title)}
        className='absolute top-0 right-0 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100'
      >
        <DropdownMenuItem onClick={() => window.open(link.url, '_blank', 'noopener')}>
          <ExternalLinkIcon aria-hidden />
          {t.openInNewTab}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit}>
          <PencilIcon aria-hidden />
          {t.edit}
        </DropdownMenuItem>
        {otherGroups.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInputIcon aria-hidden />
              {t.moveTo}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className='max-w-60'>
              {otherGroups.map((group) => (
                <DropdownMenuItem key={group.id} onClick={() => moveLink(link.id, group.id)}>
                  <span className='truncate'>{group.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuItem disabled={index === 0} onClick={() => shiftLink(link, groupId, -1)}>
          <ArrowLeftIcon aria-hidden />
          {t.moveLeft}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index === count - 1} onClick={() => shiftLink(link, groupId, 1)}>
          <ArrowRightIcon aria-hidden />
          {t.moveRight}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant='destructive' onClick={() => deleteLink(link)}>
          <Trash2Icon aria-hidden />
          {t.delete}
        </DropdownMenuItem>
      </ActionsMenu>
    </li>
  );
}
