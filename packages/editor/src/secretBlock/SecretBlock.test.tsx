import '@testing-library/jest-dom/vitest';
import type { JSONContent } from '@tiptap/core';
import { Document } from '@tiptap/extension-document';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SecretBlockContext, type SecretContent, type SecretSession, type SecretVault } from './context';
import { SecretBlock } from './SecretBlock';

const SECRET = 'API_KEY=12345';
const labels = {
  title: 'Заголовок',
  titleHint: 'Заголовок не шифруется',
  text: 'Секрет',
  show: 'Показать',
  hide: 'Скрыть',
  copy: 'Скопировать',
  copied: 'Скопировано',
  damaged: 'Секрет повреждён',
};

// Настоящее шифрование: с заглушкой проверка на утечку ничего бы не значила
const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const toBinary = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));
const fromBinary = (data: Uint8Array) => Array.from(data, (byte) => String.fromCharCode(byte)).join('');

const createSession = (): SecretSession => ({
  async encrypt(text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new Uint8Array(new TextEncoder().encode(text)),
    );
    return { iv: btoa(fromBinary(iv)), ciphertext: btoa(fromBinary(new Uint8Array(data))) };
  },
  async decrypt({ iv, ciphertext }) {
    const params = { name: 'AES-GCM', iv: toBinary(atob(iv)) };
    return new TextDecoder().decode(await crypto.subtle.decrypt(params, key, toBinary(atob(ciphertext))));
  },
});

let session: SecretSession | null;
let listeners: Set<() => void>;
const setSession = (value: SecretSession | null) =>
  act(() => {
    session = value;
    listeners.forEach((listener) => listener());
  });

const requestSession = vi.fn<SecretVault['requestSession']>();
const vault: SecretVault = {
  getSession: () => session,
  subscribe: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  requestSession,
};

let editor: Editor;
/** Всё, что когда-либо проходило через редактор: шаги транзакций попадают в историю и автосохранение. */
let steps: string[];

function TestEditor({ content, isEditable }: { content: JSONContent; isEditable: boolean }) {
  const instance = useEditor({
    extensions: [Document, Paragraph, Text, UndoRedo, SecretBlock],
    content,
    editable: isEditable,
    onTransaction: ({ transaction }) => {
      steps.push(...transaction.steps.map((step) => JSON.stringify(step.toJSON())));
    },
    onCreate: (event) => {
      editor = event.editor;
    },
  });
  return (
    <SecretBlockContext value={{ vault, labels }}>
      <EditorContent editor={instance} />
    </SecretBlockContext>
  );
}

const doc = (...blocks: JSONContent[]): JSONContent => ({ type: 'doc', content: [...blocks, { type: 'paragraph' }] });
const secretBlock = (attrs: Partial<SecretContent> = {}) => ({
  type: 'secretBlock',
  attrs: { title: 'Почта', ...attrs },
});

async function setup(content = doc(secretBlock()), isEditable = true) {
  render(<TestEditor content={content} isEditable={isEditable} />);
  await waitFor(() => expect(editor?.isDestroyed).toBe(false));
  return userEvent.setup();
}

const button = (name: string) => screen.findByRole('button', { name });
const field = () => screen.findByLabelText<HTMLTextAreaElement>('Секрет');
const attrs = () => editor.getJSON().content[0]!.attrs as { title: string } & SecretContent;
/** Ждёт, пока в документ попадёт именно этот текст. */
const waitForSaved = (text: string) =>
  waitFor(async () => expect(attrs().ciphertext && (await createSession().decrypt(attrs()))).toBe(text));

beforeEach(() => {
  steps = [];
  session = null;
  listeners = new Set();
  requestSession.mockReset();
  requestSession.mockImplementation(async () => {
    if (!session) setSession(createSession());
    return session;
  });
});
afterEach(cleanup);

test('исходного текста нет ни в документе, ни в истории, ни в буфере обмена', async () => {
  const user = await setup();
  await user.click(await button('Показать'));
  await user.type(await field(), SECRET);
  await waitForSaved(SECRET);
  act(() => void editor.commands.undo());
  act(() => void editor.commands.redo());
  act(() => void editor.commands.selectAll());

  const { dom, text } = editor.view.serializeForClipboard(editor.state.selection.content());
  const outputs = [JSON.stringify(editor.getJSON()), editor.getHTML(), editor.getText(), dom.innerHTML, text, ...steps];
  expect(steps.length).toBeGreaterThan(0);
  // Ни целиком, ни по частям: набор идёт посимвольно
  for (const output of outputs) expect(output).not.toMatch(/API|KEY|_K|=1/);
  expect(dom.innerHTML).toContain('data-ciphertext');
  expect(editor.getText()).toContain('Почта');
});

test('закрытие хранилища убирает текст со страницы, новое открытие его не показывает', async () => {
  const user = await setup();
  await user.click(await button('Показать'));
  await user.type(await field(), SECRET);
  // Закрытие сразу после набора: последняя буква ещё шифруется
  setSession(null);
  expect(screen.queryByLabelText('Секрет')).not.toBeInTheDocument();
  expect(document.documentElement.outerHTML).not.toContain('API');
  await waitForSaved(SECRET);

  setSession(createSession());
  expect(screen.queryByLabelText('Секрет')).not.toBeInTheDocument();
  await user.click(await button('Показать'));
  await waitFor(async () => expect(await field()).toHaveValue(SECRET));
});

test('отказ открыть хранилище оставляет блок скрытым', async () => {
  requestSession.mockResolvedValue(null);
  const user = await setup();
  await user.click(await button('Показать'));
  expect(await button('Показать')).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByLabelText('Секрет')).not.toBeInTheDocument();
});

test('показывается только нажатый блок', async () => {
  const user = await setup(doc(secretBlock({ ...(await createSession().encrypt('первый')) }), secretBlock()));
  await user.click((await screen.findAllByRole('button', { name: 'Показать' }))[0]!);
  await field();
  expect(screen.getAllByLabelText('Секрет')).toHaveLength(1);
  expect(await button('Показать')).toBeInTheDocument();
});

test('повреждённый секрет показывает ошибку и не даёт себя затереть', async () => {
  const content = await createSession().encrypt(SECRET);
  const damaged = { ...content, ciphertext: btoa(`x${atob(content.ciphertext).slice(1)}`) };
  const user = await setup(doc(secretBlock(damaged)));
  await user.click(await button('Показать'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Секрет повреждён');
  expect(screen.queryByLabelText('Секрет')).not.toBeInTheDocument();
  expect(attrs()).toMatchObject(damaged);
});

test('отмена не возвращает старый секрет, но возвращает заголовок и удалённый блок', async () => {
  const user = await setup();
  await user.click(await button('Показать'));
  await user.type(await field(), SECRET);
  await waitForSaved(SECRET);

  await user.type(screen.getByLabelText('Заголовок'), '!');
  expect(attrs().title).toBe('Почта!');
  act(() => void editor.commands.undo());
  expect(attrs().title).toBe('Почта');
  await waitForSaved(SECRET);

  act(() => void editor.commands.deleteRange({ from: 0, to: 1 }));
  expect(editor.getJSON().content[0]!.type).toBe('paragraph');
  act(() => void editor.commands.undo());
  await waitForSaved(SECRET);
});

test('вставка командой отменяется и повторяется вместе с введённым секретом', async () => {
  const user = await setup(doc());
  act(() => void editor.commands.insertSecretBlock());
  await user.click(await button('Показать'));
  await user.type(await field(), SECRET);
  await waitForSaved(SECRET);

  act(() => void editor.commands.undo());
  expect(JSON.stringify(editor.getJSON())).not.toContain('secretBlock');
  act(() => void editor.commands.redo());
  await waitForSaved(SECRET);
});

test('секрет, изменённый на другом устройстве, обновляется на экране', async () => {
  const user = await setup(doc(secretBlock(await createSession().encrypt('старый'))));
  await user.click(await button('Показать'));
  await waitFor(async () => expect(await field()).toHaveValue('старый'));

  const next = await createSession().encrypt('новый');
  act(() => {
    const { tr } = editor.state;
    editor.view.dispatch(tr.setNodeAttribute(0, 'iv', next.iv).setNodeAttribute(0, 'ciphertext', next.ciphertext));
  });
  await waitFor(async () => expect(await field()).toHaveValue('новый'));
});

test('без права правки секрет можно посмотреть и скопировать, но не изменить', async () => {
  const user = await setup(doc(secretBlock(await createSession().encrypt(SECRET))), false);
  await user.click(await button('Показать'));
  await waitFor(async () => expect(await field()).toHaveValue(SECRET));
  expect(await field()).toHaveAttribute('readonly');
  expect(screen.queryByLabelText('Заголовок')).not.toBeInTheDocument();

  await user.click(await button('Скопировать'));
  await button('Скопировано');
  expect(await navigator.clipboard.readText()).toBe(SECRET);
});

test('блок переживает копирование через HTML', async () => {
  await setup(doc(secretBlock(await createSession().encrypt(SECRET))));
  const before = attrs();
  act(() => void editor.commands.setContent(editor.getHTML()));
  expect(attrs()).toEqual(before);
});

test('поле закрыто от проверки орфографии и автозаполнения', async () => {
  const user = await setup();
  await user.click(await button('Показать'));
  const textarea = await field();
  expect(textarea).toHaveAttribute('spellcheck', 'false');
  expect(textarea).toHaveAttribute('autocomplete', 'off');
  expect(textarea).toHaveAttribute('translate', 'no');
});
