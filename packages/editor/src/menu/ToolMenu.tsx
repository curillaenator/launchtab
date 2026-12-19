import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@launchtab/ui/components/dropdown-menu';
import { ToolbarButton } from '@launchtab/ui/components/toolbar';
import type { Editor } from '@tiptap/core';
import type { ReactNode } from 'react';

interface ToolProps {
  label: string;
  /** Без подписи на экране видна только иконка. */
  hasText?: boolean;
  icon?: ReactNode;
}

interface ToolButtonProps extends ToolProps {
  isActive?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}

export function ToolButton({ label, hasText, icon, isActive, isDisabled, onClick }: ToolButtonProps) {
  return (
    <ToolbarButton
      aria-label={hasText ? undefined : label}
      title={hasText ? undefined : label}
      aria-pressed={isActive}
      disabled={isDisabled}
      onClick={onClick}
    >
      {icon}
      {hasText && label}
    </ToolbarButton>
  );
}

/** Кнопка панели с выпадающим списком. После закрытия курсор возвращается в текст. */
export function ToolMenu({
  editor,
  label,
  hasText,
  icon,
  children,
}: ToolProps & { editor: Editor; children: ReactNode }) {
  return (
    <DropdownMenu>
      <ToolbarButton
        aria-label={hasText ? undefined : label}
        title={hasText ? undefined : label}
        render={<DropdownMenuTrigger />}
      >
        {icon}
        {hasText && label}
      </ToolbarButton>
      <DropdownMenuContent
        className='w-auto min-w-48'
        // Окно, открытое пунктом меню, забирает фокус само
        finalFocus={() => (document.querySelector('[role=dialog]') ? false : editor.view.dom)}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
