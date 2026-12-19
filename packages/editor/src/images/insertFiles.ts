import { toast } from '@launchtab/ui/components/sonner';
import type { Editor } from '@tiptap/core';
import type { Transaction } from '@tiptap/pm/state';
import { insertBlock } from '../insertBlock';
import type { EditorLabels } from '../labels';
import { ImageError, prepareImage } from './compress';
import type { NoteImages } from './context';

export const imageFiles = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));

/**
 * При копировании с сайта в буфере лежит и разметка, и сама картинка. Файл берётся, только если кроме
 * картинки ничего нет: иначе пропал бы текст вокруг неё.
 */
export function isOnlyImage(html: string): boolean {
  if (!html) return true;
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  return body.querySelectorAll('img').length === 1 && !body.textContent.trim() && !body.querySelector('table');
}

/** Сжимает файлы и вставляет их туда, где стоял курсор, даже если текст рядом за это время изменился. */
export async function insertFiles(
  editor: Editor,
  images: NoteImages,
  labels: EditorLabels,
  files: File[],
  position = editor.state.selection.to,
) {
  let target = position;
  const follow = ({ transaction }: { transaction: Transaction }) => {
    target = transaction.mapping.map(target);
  };
  editor.on('transaction', follow);
  try {
    for (const file of files) {
      try {
        const prepared = await prepareImage(file);
        if (editor.isDestroyed) return;
        const imageId = images.add(prepared);
        editor.commands.command(insertBlock(({ nodes }) => nodes.image!.create({ imageId }), target));
        target = editor.state.selection.from;
      } catch (error) {
        toast.error(labels.image.errors[error instanceof ImageError ? error.problem : 'unreadable'](file.name));
      }
    }
  } finally {
    editor.off('transaction', follow);
  }
}
