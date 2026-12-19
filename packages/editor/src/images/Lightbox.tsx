import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogTitle } from '@launchtab/ui/components/dialog';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLabels } from '../context';

const MAX_ZOOM = 5;
const STEP = 1.25;
const clamp = (zoom: number) => Math.min(MAX_ZOOM, Math.max(1, zoom));

interface LightboxProps {
  url: string;
  alt: string;
  /** Фон схемы прозрачный, а линии чёрные: в тёмном режиме их не было бы видно. */
  isDiagram: boolean;
  onClose: () => void;
}

/** Картинка на весь экран. Масштаб: кнопки, двойное нажатие, колесо с Ctrl или щипок на трекпаде. */
export function Lightbox({ url, alt, isDiagram, onClose }: LightboxProps) {
  const labels = useLabels();
  const [isOpen, setIsOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const area = useRef<HTMLDivElement>(null);

  // React вешает wheel как пассивный, и страница увеличилась бы вместе с картинкой
  useEffect(() => {
    const element = area.current;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      setZoom((current) => clamp(current * Math.exp(-event.deltaY / 100)));
    };
    element?.addEventListener('wheel', onWheel, { passive: false });
    return () => element?.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} onOpenChangeComplete={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={labels.close}
        className='flex h-dvh max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none'
      >
        <div className='flex h-12 shrink-0 items-center gap-1 pr-12 pl-4'>
          <DialogTitle className='min-w-0 flex-1 truncate leading-normal'>{alt}</DialogTitle>
          <Button
            variant='ghost'
            size='icon'
            className='size-10'
            aria-label={labels.image.zoomOut}
            disabled={zoom === 1}
            onClick={() => setZoom(clamp(zoom / STEP))}
          >
            <MinusIcon aria-hidden />
          </Button>
          <output className='w-12 text-center tabular-nums'>{Math.round(zoom * 100)}%</output>
          <Button
            variant='ghost'
            size='icon'
            className='size-10'
            aria-label={labels.image.zoomIn}
            disabled={zoom === MAX_ZOOM}
            onClick={() => setZoom(clamp(zoom * STEP))}
          >
            <PlusIcon aria-hidden />
          </Button>
        </div>
        <div ref={area} className='flex min-h-0 flex-1 overflow-auto' tabIndex={0} role='group' aria-label={alt}>
          <img
            src={url}
            alt={alt}
            referrerPolicy='no-referrer'
            className={`m-auto shrink-0 object-contain ${isDiagram ? 'bg-white' : ''}`}
            style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
            onDoubleClick={() => setZoom(zoom === 1 ? 2 : 1)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
