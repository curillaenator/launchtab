import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogTitle } from '@launchtab/ui/components/dialog';
import { toast } from '@launchtab/ui/components/sonner';
import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useLabels } from '../context';
import { insertBlock } from '../insertBlock';
import type { EditorLanguage } from '../labels';
import { useNoteImages } from './context';
import { fitsDatabase, pngFromDataUrl, pngToDataUrl } from './png';

const ORIGIN = 'https://embed.diagrams.net';

interface DiagramDialogProps {
  editor: Editor;
  language: EditorLanguage;
  onClose: () => void;
}

interface DiagramMessage {
  event?: string;
  data?: unknown;
}

/** Редактор draw.io на весь экран. Открывает выделенную схему или создаёт новую. */
export function DiagramDialog({ editor, language, onClose }: DiagramDialogProps) {
  const labels = useLabels();
  const images = useNoteImages();
  const frame = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [target] = useState(() => {
    const { selection } = editor.state;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'diagram') return null;
    const image = images.get(selection.node.attrs.imageId);
    return { position: selection.from, imageId: selection.node.attrs.imageId as string, image };
  });
  const [address] = useState(() => {
    const isDark = document.documentElement.classList.contains('dark');
    const parameters = { embed: '1', proto: 'json', spin: '1', libraries: '1', noSaveBtn: '1' };
    return `${ORIGIN}/?${new URLSearchParams({ ...parameters, lang: language, dark: isDark ? '1' : '0' })}`;
  });

  const send = (message: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(message), ORIGIN);

  function save(data: unknown) {
    const file = typeof data === 'string' ? pngFromDataUrl(data) : null;
    if (!file || !fitsDatabase(file)) {
      toast.error(file ? labels.image.diagramTooLarge : labels.image.diagramFailed);
      // Окно остаётся открытым: схему можно упростить и сохранить ещё раз
      send({ action: 'spinner', show: false });
      return;
    }
    const imageId = images.add(file);
    const { state, view } = editor;
    // Записанный файл не меняется: правка создаёт новый, а старый нужен для отмены
    const node = target && state.doc.nodeAt(target.position);
    if (target && node?.attrs.imageId === target.imageId)
      view.dispatch(state.tr.setNodeAttribute(target.position, 'imageId', imageId));
    else editor.commands.command(insertBlock(({ nodes }) => nodes.diagram!.create({ imageId })));
    onClose();
  }

  const onMessage = useEffectEvent((event: MessageEvent) => {
    // Написать сообщение может любое окно, в том числе другая вкладка
    if (event.origin !== ORIGIN || event.source !== frame.current?.contentWindow || typeof event.data !== 'string')
      return;
    let message: DiagramMessage;
    try {
      message = JSON.parse(event.data) as DiagramMessage;
    } catch {
      return;
    }
    if (message.event === 'init') {
      setIsReady(true);
      const image = target?.image;
      send({ action: 'load', xml: image?.status === 'ready' ? pngToDataUrl(image.file) : '', autosave: 0 });
    } else if (message.event === 'save') {
      send({ action: 'export', format: 'xmlpng', spinKey: 'saving' });
    } else if (message.event === 'export') {
      save(message.data);
    } else if (message.event === 'exit') {
      onClose();
    }
  });

  useEffect(() => {
    const listener = (event: MessageEvent) => onMessage(event);
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  return (
    // Escape и нажатие мимо не закрывают: несохранённая схема пропала бы без вопроса. Выход есть в самом draw.io
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !isReady && onClose()}>
      <DialogContent
        className='block h-dvh max-w-none rounded-none p-0 sm:max-w-none'
        finalFocus={() => editor.view.dom}
      >
        <DialogTitle className='sr-only'>{labels.image.diagramEditor}</DialogTitle>
        {!isReady && (
          <div className='absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 text-center'>
            <p role='status'>{labels.image.diagramLoading}</p>
            <Button variant='outline' className='h-10' onClick={onClose}>
              {labels.close}
            </Button>
          </div>
        )}
        <iframe
          ref={frame}
          src={address}
          title={labels.image.diagramEditor}
          className={`size-full border-0 ${isReady ? '' : 'invisible'}`}
        />
      </DialogContent>
    </Dialog>
  );
}
