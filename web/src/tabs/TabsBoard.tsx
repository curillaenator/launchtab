import type { Link, LinkGroup } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { useLastOpened } from '@/data/lastOpened';
import { DragArea } from '@/drag/DragArea';
import { useDictionary } from '@/i18n/useDictionary';
import { moveGroup, moveLink } from './actions';
import { ownLinks, visibleLinks } from './data';
import { CreateGroupDialog, GroupBar } from './GroupBar';
import { CARD_CLASS, LinkCard } from './LinkCard';
import { LinkDialog } from './LinkDialog';
import { GRID_CLASS, GROUP_LIST } from './constants';

export default function TabsBoard({ groups, links }: { groups: LinkGroup[]; links: Link[] }) {
  const t = useDictionary().tabs;
  const lastGroupId = useLastOpened((state) => state.linkGroupId);
  const [dialog, setDialog] = useState<'createGroup' | 'createLink' | Link | null>(null);
  const close = () => setDialog(null);

  const selected = groups.find((group) => group.id === lastGroupId) ?? groups[0];
  if (!selected) {
    return (
      <EmptyState text={t.noGroups}>
        <Button className='h-10' onClick={() => setDialog('createGroup')}>
          {t.createGroup}
        </Button>
        {dialog === 'createGroup' && <CreateGroupDialog onClose={close} />}
      </EmptyState>
    );
  }

  const shown = visibleLinks(groups, links, selected.id);

  function sort(list: string, id: string, index: number) {
    void (list === GROUP_LIST ? moveGroup(id, index) : moveLink(id, selected!.id, index));
  }
  function dropInto(linkId: string, groupId: string) {
    if (groupId !== selected!.id) void moveLink(linkId, groupId);
  }

  return (
    <DragArea onSort={sort} onDropInto={dropInto}>
      <div className='flex flex-col gap-4'>
        <h1 className='sr-only'>Tabs</h1>
        <GroupBar groups={groups} selected={selected} linkCount={ownLinks(links, selected.id).length} />
        {shown.length === 0 ? (
          <EmptyState text={t.emptyGroup}>
            <Button className='h-10' onClick={() => setDialog('createLink')}>
              {t.addLink}
            </Button>
          </EmptyState>
        ) : (
          <ul aria-label={selected.name} className={GRID_CLASS}>
            {shown.map((link, index) => (
              <LinkCard
                key={link.id}
                link={link}
                index={index}
                count={shown.length}
                groupId={selected.id}
                groups={groups}
                onEdit={() => setDialog(link)}
              />
            ))}
            <li>
              <button
                type='button'
                aria-label={t.addLink}
                title={t.addLink}
                className={`${CARD_CLASS} border-dashed bg-transparent text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`}
                onClick={() => setDialog('createLink')}
              >
                <PlusIcon aria-hidden />
              </button>
            </li>
          </ul>
        )}
        {dialog === 'createLink' && <LinkDialog groupId={selected.id} groups={groups} onClose={close} />}
        {dialog !== null && typeof dialog === 'object' && (
          <LinkDialog link={dialog} groupId={selected.id} groups={groups} onClose={close} />
        )}
      </div>
    </DragArea>
  );
}
