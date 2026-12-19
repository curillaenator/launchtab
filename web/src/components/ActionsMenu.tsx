import { Button } from '@launchtab/ui/components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@launchtab/ui/components/dropdown-menu';
import { EllipsisIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { useActionsMenu } from './useActionsMenu';

interface ActionsMenuProps {
  label: string;
  menu: ReturnType<typeof useActionsMenu>;
  className?: string;
  children: ReactNode;
}

export function ActionsMenu({ label, menu, className = '', children }: ActionsMenuProps) {
  const { isOpen, point, setIsOpen } = menu;

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        render={
          <Button variant='ghost' size='icon' className={`size-10 ${className}`} data-no-drag aria-label={label} />
        }
      >
        <EllipsisIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className='w-auto max-w-72 min-w-48'
        align={point ? 'start' : 'end'}
        anchor={point ? { getBoundingClientRect: () => DOMRect.fromRect(point) } : undefined}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
