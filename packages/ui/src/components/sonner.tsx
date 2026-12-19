import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Тему передаёт приложение: next-themes из исходного компонента shadcn здесь не нужен. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className='toaster group'
      icons={{
        success: <CircleCheckIcon className='size-4' />,
        info: <InfoIcon className='size-4' />,
        warning: <TriangleAlertIcon className='size-4' />,
        error: <OctagonXIcon className='size-4' />,
        loading: <Loader2Icon className='size-4 animate-spin' />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as CSSProperties
      }
      // Кнопку в сообщении должно быть удобно нажать пальцем
      toastOptions={{ classNames: { actionButton: 'pointer-coarse:h-10! pointer-coarse:px-3!' } }}
      {...props}
    />
  );
}

export { toast } from 'sonner';
