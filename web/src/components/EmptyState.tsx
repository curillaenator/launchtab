import type { ReactNode } from 'react';
import { PANEL_CLASS } from '@/backgrounds/panel';

/** Пояснение вместо пустого места и действие, с которого начать. */
export function EmptyState({ title, text, children }: { title?: string; text: string; children?: ReactNode }) {
  return (
    <div className={`mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center ${PANEL_CLASS}`}>
      {title && <h1 className='text-2xl font-semibold'>{title}</h1>}
      <p className='text-muted-foreground'>{text}</p>
      {children}
    </div>
  );
}
