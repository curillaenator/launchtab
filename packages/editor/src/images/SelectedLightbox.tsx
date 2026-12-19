import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { useState } from 'react';
import { useLabels } from '../context';
import { useImage } from './context';
import { Lightbox } from './Lightbox';

/** При правке нажатие на картинку выделяет её, поэтому на весь экран она открывается кнопкой. */
export function SelectedLightbox({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const labels = useLabels().image;
  const [node] = useState(() => {
    const { selection } = editor.state;
    return selection instanceof NodeSelection ? selection.node : null;
  });
  const image = useImage(node?.attrs.imageId ?? null);
  const url = image.status === 'ready' ? image.url : node?.attrs.src;
  if (!node || !url) return null;

  const isDiagram = node.type.name === 'diagram';
  const alt = node.attrs.alt || (isDiagram ? labels.diagram : labels.image);
  return <Lightbox url={url} alt={alt} isDiagram={isDiagram} onClose={onClose} />;
}
