import { getSchema, type JSONContent } from '@tiptap/core';
import { Node, type Schema } from '@tiptap/pm/model';
import { createExtensions } from './extensions';
import { EDITOR_LABELS } from './labels';
import { SCHEMA_VERSION } from './schemaVersion';

let cachedSchema: Schema | undefined;
export const getNoteSchema = () =>
  (cachedSchema ??= getSchema(createExtensions(EDITOR_LABELS.ru, { openDialog: () => {}, pickImages: () => {} })));

type Attributes = Record<string, unknown> | undefined;

/** ProseMirror молча отбрасывает незнакомые атрибуты, поэтому они проверяются отдельно. */
const hasOnlyKnown = (attributes: Attributes, known: Record<string, unknown> | undefined) =>
  Object.keys(attributes ?? {}).every((name) => known && name in known);

function isKnown(content: JSONContent, schema: Schema): boolean {
  const type = schema.nodes[content.type ?? ''];
  if (!type || !hasOnlyKnown(content.attrs, type.spec.attrs)) return false;
  const areMarksKnown = (content.marks ?? []).every((mark) => {
    const markType = schema.marks[mark.type];
    return markType && hasOnlyKnown(mark.attrs, markType.spec.attrs);
  });
  return areMarksKnown && (content.content ?? []).every((child) => isKnown(child, schema));
}

function isValid(content: JSONContent, schema: Schema): boolean {
  try {
    Node.fromJSON(schema, content).check();
    return true;
  } catch {
    return false;
  }
}

/** Оставляет то, что можно показать: текст и знакомые блоки. */
function toReadable(content: JSONContent, schema: Schema): JSONContent[] {
  const type = schema.nodes[content.type ?? ''];
  const children = (content.content ?? []).flatMap((child) => toReadable(child, schema));
  if (!type) return children.map((child) => (child.type === 'text' ? { type: 'paragraph', content: [child] } : child));

  const marks = content.marks?.filter((mark) => isValidMark(mark, schema));
  const readable: JSONContent = { ...content, ...(content.content && { content: children }), ...(marks && { marks }) };
  if (content.type === 'doc' || isValid(readable, schema)) return [readable];

  const withoutAttributes = { ...readable, attrs: undefined };
  return isValid(withoutAttributes, schema) ? [withoutAttributes] : children;
}

function isValidMark(mark: { type: string; attrs?: Attributes }, schema: Schema): boolean {
  return isValid(
    { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '-', marks: [mark] }] }] },
    schema,
  );
}

export interface OpenedDocument {
  content: JSONContent;
  /** false: документ показан не полностью, сохранять его нельзя. */
  isSupported: boolean;
}

/** Проверяет документ перед открытием. Незнакомые части нельзя стереть автосохранением. */
export function openDocument(content: JSONContent, schemaVersion: number): OpenedDocument {
  const schema = getNoteSchema();
  if (schemaVersion <= SCHEMA_VERSION && isKnown(content, schema) && isValid(content, schema))
    return { content, isSupported: true };

  const [readable] = toReadable(content, schema);
  if (readable && isValid(readable, schema)) return { content: readable, isSupported: false };

  // Блоки оказались там, где их не бывает: остаётся только текст
  const texts: string[] = [];
  const collect = (node: JSONContent) => {
    if (node.text) texts.push(node.text);
    node.content?.forEach(collect);
  };
  collect(content);
  const paragraphs = texts.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] }));
  return {
    content: { type: 'doc', content: paragraphs.length ? paragraphs : [{ type: 'paragraph' }] },
    isSupported: false,
  };
}
