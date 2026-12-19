import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useLabels } from '../context';
import { useImage } from './context';
import { Lightbox } from './Lightbox';
import { IMAGE_WIDTHS } from './widths';

interface PictureProps extends ReactNodeViewProps {
  kind: 'image' | 'diagram';
}

export const ImageView = (props: ReactNodeViewProps) => <Picture {...props} kind='image' />;
export const DiagramView = (props: ReactNodeViewProps) => <Picture {...props} kind='diagram' />;

function Picture({ node, editor, getPos, updateAttributes, kind }: PictureProps) {
  const labels = useLabels().image;
  const { imageId, src, alt, width } = node.attrs as {
    imageId: string | null;
    src?: string | null;
    alt: string;
    width?: number;
  };
  const image = useImage(imageId);
  const [hasFailed, setHasFailed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [draggedWidth, setDraggedWidth] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  // Вставлено из другой заметки: ссылка переводится на свою копию
  const copyId = image.status === 'copied' ? image.imageId : null;
  useEffect(() => {
    const position = getPos();
    if (!copyId || !editor.isEditable || position === undefined) return;
    const transaction = editor.state.tr.setNodeAttribute(position, 'imageId', copyId);
    editor.view.dispatch(transaction.setMeta('addToHistory', false));
  }, [copyId, editor, getPos]);

  const url = image.status === 'ready' ? image.url : src;
  const isMissing = hasFailed || (!url && image.status === 'missing');
  const size = image.status === 'ready' ? image.file : undefined;
  const name = alt || (kind === 'diagram' ? labels.diagram : labels.image);

  function resize(event: PointerEvent<HTMLElement>) {
    const { left } = frame.current!.getBoundingClientRect();
    const column = frame.current!.parentElement!.getBoundingClientRect().width;
    const percent = ((event.clientX - left) / column) * 100;
    const nearest = IMAGE_WIDTHS.reduce<number>((a, b) => (Math.abs(b - percent) < Math.abs(a - percent) ? b : a), 100);
    setDraggedWidth(nearest);
  }

  return (
    <NodeViewWrapper
      data-type={kind}
      style={{ '--picture-width': `${draggedWidth ?? width ?? 100}%` } as CSSProperties}
      className='flex'
    >
      <div ref={frame} data-picture>
        {isMissing ? (
          <p
            role='img'
            aria-label={`${name}. ${labels.missing}`}
            className='rounded-lg border border-dashed p-4 text-sm'
          >
            {alt && <span className='block font-medium'>{alt}</span>}
            <span className='text-muted-foreground'>{labels.missing}</span>
          </p>
        ) : url ? (
          <img
            src={url}
            alt={name}
            width={size?.width}
            height={size?.height}
            // Чужому сайту незачем знать адрес заметки
            referrerPolicy='no-referrer'
            draggable={false}
            onError={() => setHasFailed(true)}
            onClick={() => !editor.isEditable && setIsOpen(true)}
          />
        ) : (
          <div role='status' aria-label={labels.loading} className='aspect-3/2 animate-pulse rounded-lg bg-muted' />
        )}
        {kind === 'image' && editor.isEditable && url && !isMissing && (
          // Для клавиатуры есть выбор ширины в инструментах блока
          <span
            aria-hidden
            data-resize-handle
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setDraggedWidth(width ?? 100);
            }}
            onPointerMove={(event) => draggedWidth !== null && resize(event)}
            onPointerUp={() => {
              if (draggedWidth !== null && draggedWidth !== width) updateAttributes({ width: draggedWidth });
              setDraggedWidth(null);
            }}
            onPointerCancel={() => setDraggedWidth(null)}
          />
        )}
        {!editor.isEditable && url && !isMissing && (
          <button type='button' className='sr-only' onClick={() => setIsOpen(true)}>
            {labels.open}: {name}
          </button>
        )}
      </div>
      {isOpen && url && (
        <Lightbox url={url} alt={name} isDiagram={kind === 'diagram'} onClose={() => setIsOpen(false)} />
      )}
    </NodeViewWrapper>
  );
}
