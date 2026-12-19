import type { JSONContent } from '@tiptap/core';
import { toHref } from '../href';
import type { ConvertedNote } from './convert';
import { toEmoji } from './emoji';

/** Новые имена старых узлов. Остальные не менялись. */
const RENAMED: Record<string, string> = {
  info: 'callout',
  blocksGrid: 'columns',
  tableOfContent: 'tableOfContents',
  drawio: 'diagram',
};

interface Summary {
  text: string;
  blocks: Map<string, number>;
  links: string[];
  files: string[];
}

const emptySummary = (): Summary => ({ text: '', blocks: new Map(), links: [], files: [] });

const walk = (node: JSONContent, visit: (node: JSONContent) => void) => {
  visit(node);
  node.content?.forEach((child) => walk(child, visit));
};

function summarizeLegacy(legacy: JSONContent): Summary {
  const summary = emptySummary();
  const count = (type: string) => summary.blocks.set(type, (summary.blocks.get(type) ?? 0) + 1);
  walk(legacy, ({ type = '', text, attrs, marks, content }) => {
    const file = type === 'image' ? attrs?.src : type === 'drawio' ? attrs?.xmlpng : null;
    // Пустые формы загрузки картинки и схемы не переносятся
    if ((type === 'image' || type === 'drawio') && !file) return;
    if (type === 'emoji') summary.text += toEmoji(attrs?.shortName) ?? '';
    else if (type === 'text') summary.text += text ?? '';
    else if (type === 'routeLink') {
      const noteId = /^\/notes\/([^/?#]+)$/.exec(attrs?.to)?.[1];
      count(noteId ? 'noteLink' : 'paragraph');
      summary.links.push(attrs?.to);
      if (!noteId && !content?.length) summary.text += attrs?.to;
    } else count(RENAMED[type] ?? type);

    if (typeof file === 'string') {
      if (file.startsWith('data:')) summary.files.push(file.slice(file.indexOf(',') + 1));
      else summary.links.push(file);
    }
    for (const mark of marks ?? []) if (mark.type === 'link') summary.links.push(toHref(mark.attrs?.href ?? '') ?? '');
  });
  return summary;
}

function summarizeConverted({ content, images }: ConvertedNote): Summary {
  const summary = emptySummary();
  const files = new Map(images.map(({ id, file }) => [id, file]));
  walk(content, ({ type = '', text, attrs, marks }) => {
    if (type === 'text') summary.text += text ?? '';
    else summary.blocks.set(type, (summary.blocks.get(type) ?? 0) + 1);
    if (type === 'noteLink') summary.links.push(`/notes/${encodeURIComponent(attrs?.noteId)}`);
    if (attrs?.src) summary.links.push(attrs.src);
    const file = files.get(attrs?.imageId);
    if (file) summary.files.push(btoa(Array.from(file.data, (byte) => String.fromCharCode(byte)).join('')));
    for (const mark of marks ?? []) if (mark.type === 'link') summary.links.push(mark.attrs?.href);
  });
  return summary;
}

const isSameList = (one: string[], other: string[]) =>
  one.length === other.length && one.every((item, index) => item === other[index]);

/**
 * Сверяет заметку до и после преобразования: весь текст, число блоков каждого вида, адреса ссылок, байты файлов.
 * Считает сама, не пользуясь результатами преобразования. Возвращает расхождения без содержимого заметки.
 */
export function compareWithLegacy(legacy: JSONContent, converted: ConvertedNote): string[] {
  const before = summarizeLegacy(legacy);
  const after = summarizeConverted(converted);
  const differences: string[] = [];
  if (before.text !== after.text) differences.push(`текст: было ${before.text.length}, стало ${after.text.length}`);
  if (!isSameList(before.links, after.links))
    differences.push(`ссылки: было ${before.links.length}, стало ${after.links.length}`);
  if (!isSameList(before.files, after.files))
    differences.push(`файлы: было ${before.files.length}, стало ${after.files.length}`);
  for (const type of new Set([...before.blocks.keys(), ...after.blocks.keys()])) {
    const [was = 0, now = 0] = [before.blocks.get(type), after.blocks.get(type)];
    if (was !== now) differences.push(`${type}: было ${was}, стало ${now}`);
  }
  return differences;
}
