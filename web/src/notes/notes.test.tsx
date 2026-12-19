import type { UserStore } from '@launchtab/firebase';
import { toast } from '@launchtab/ui/components/sonner';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useAccount } from '@/account/store';
import { forgetLastOpened, useLastOpened } from '@/data/lastOpened';
import { closeSubscriptions } from '@/data/subscriptions';
import { usePreferences } from '@/preferences/store';
import { routes } from '@/routes';
import { clearDrafts } from '@/test/clearDrafts';
import { useSelectedSpace } from './data';
import { editNoteContent, startNoteSync } from './sync';
import { useNoteStates } from './sync/state';

const db = vi.hoisted(() => ({}) as { spaces: Collection; notes: Collection; bodies: Bodies });
type Bodies = ReturnType<typeof import('@/test/fakeNoteBodies').fakeNoteBodies>;
type Collection = ReturnType<typeof import('@/test/fakeFirebase').fakeCollection>;

vi.mock('@/firebase', () => ({ firebaseClient: { db: {} } }));
vi.mock('@launchtab/firebase', async () => {
  const { fakeCollection } = await import('@/test/fakeFirebase');
  const { orderAt } = await vi.importActual<typeof import('../../../packages/firebase/src/order')>(
    '../../../packages/firebase/src/order',
  );
  db.spaces = fakeCollection();
  db.notes = fakeCollection();
  const { fakeNoteBodies } = await import('@/test/fakeNoteBodies');
  db.bodies = fakeNoteBodies((id, title) => void db.notes.update(anna, id, { title }));
  let nextId = 1;
  return {
    orderAt,
    newId: () => `new${nextId++}`,
    updatePreferences: vi.fn(async () => {}),
    watchSpaces: db.spaces.watch,
    watchNotes: db.notes.watch,
    createSpace: db.spaces.create,
    updateSpace: db.spaces.update,
    deleteSpace: vi.fn(async (_: UserStore, id: string) => {
      db.notes.remove(db.notes.docs.filter((note) => note.spaceId === id).map((note) => note.id));
      db.spaces.remove([id]);
    }),
    createNote: vi.fn((store: UserStore, id: string, values: { title: string }, content: object) => {
      const created = db.notes.create(store, id, { isLocked: false, publishedAt: null, ...values });
      db.bodies.put(id, values.title, content);
      return created;
    }),
    createNoteCopy: vi.fn(async (store: UserStore, id: string, values: { title: string }, content: object) => {
      await db.notes.create(store, id, { isLocked: false, publishedAt: null, ...values });
      db.bodies.put(id, values.title, content);
    }),
    updateNote: db.notes.update,
    renameNote: vi.fn((store: UserStore, id: string, title: string) => db.notes.update(store, id, { title })),
    deleteNote: vi.fn(async (_: UserStore, id: string) => {
      db.bodies.remove(id);
      db.notes.remove([id]);
    }),
    watchNoteBody: db.bodies.watch,
    saveNote: db.bodies.save,
    getNoteImages: vi.fn(async () => []),
    publishNote: vi.fn((store: UserStore, id: string) =>
      db.notes.update(store, id, { publishedAt: db.bodies.notes.get(id)!.body.updatedAt }),
    ),
    unpublishNote: vi.fn((store: UserStore, id: string) => db.notes.update(store, id, { publishedAt: null })),
    getPublishedNote: vi.fn(async () => null),
  };
});

const user = { uid: 'anna', name: 'Анна', email: 'anna@example.com', photoUrl: null };
const anna = { uid: 'anna' } as UserStore;
const note = (id: string, title: string, order: string, spaceId = 'home', values = {}) => ({
  ...{ id, title, order, spaceId, isLocked: false, publishedAt: null },
  ...values,
});

const document = (value: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }],
});

let isWide = true;
let stopSync = () => {};

beforeEach(async () => {
  await import('@launchtab/firebase');
  isWide = true;
  vi.stubGlobal('matchMedia', (media: string) =>
    Object.assign(new EventTarget(), { media, matches: media.includes('48rem') && isWide }),
  );
  usePreferences.setState({ language: 'ru', mode: 'light' });
  db.spaces.set([
    { id: 'home', name: 'Личное', order: 'a0' },
    { id: 'work', name: 'Работа', order: 'a1' },
  ]);
  db.notes.set([
    note('a', 'Альфа', 'a0'),
    note('b', 'Бета', 'a1'),
    note('c', '', 'a2'),
    note('w', 'Дело', 'a0', 'work'),
  ]);
  db.bodies.clear();
  for (const { id, title } of db.notes.docs) db.bodies.put(id, title as string, document(id));
  vi.clearAllMocks();
  stopSync = startNoteSync(anna);
  useAccount.setState({ user, store: anna, lastSpaceId: 'home', error: null });
});
afterEach(async () => {
  act(() => {
    stopSync();
    toast.dismiss();
    closeSubscriptions();
    forgetLastOpened();
    useSelectedSpace.setState({ spaceId: null });
  });
  vi.restoreAllMocks();
  await clearDrafts();
});

async function open(path = '/notes') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole('navigation', { name: 'Заметки' });
  return { router, user: userEvent.setup() };
}

const list = () => screen.getByRole('navigation', { name: 'Заметки' });
const titles = () =>
  within(list())
    .queryAllByRole('link')
    .map((link) => link.getAttribute('title'));
const path = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.pathname;
const titleField = () => screen.findByRole('textbox', { name: 'Название заметки' });

type User = ReturnType<typeof userEvent.setup>;
async function choose(user: User, menu: RegExp | string, item: string) {
  await user.click(within(list()).getByRole('button', { name: menu }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
}
async function chooseSpace(user: User, name: string) {
  await user.click(screen.getByRole('button', { name: /^Спейс: / }));
  await user.click(await screen.findByRole('menuitemradio', { name }));
}

describe('вход на вкладку', () => {
  test('гость видит приглашение', () => {
    useAccount.setState({ user: null, store: null });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/notes'] })} />);
    expect(screen.getByRole('heading', { name: 'Ваши заметки' })).toBeInTheDocument();
  });

  test('открывается последняя заметка, а без неё первая', async () => {
    const first = await open();
    await waitFor(() => expect(path(first.router)).toBe('/notes/a'));
    await first.user.click(within(list()).getByRole('link', { name: /Бета/ }));
    expect(useLastOpened.getState().noteId).toBe('b');
    act(() => void first.router.navigate('/notes'));
    await waitFor(() => expect(path(first.router)).toBe('/notes/b'));
  });

  test('на телефоне открывается список, у заметки есть возврат', async () => {
    isWide = false;
    const { router, user } = await open();
    expect(path(router)).toBe('/notes');
    await user.click(within(list()).getByRole('link', { name: /Бета/ }));
    await user.click(screen.getByRole('link', { name: 'К списку заметок' }));
    expect(path(router)).toBe('/notes');
  });

  test('заметка по ссылке переключает список на свой спейс, смена спейса её не закрывает', async () => {
    const { router, user } = await open('/notes/w');
    await waitFor(() => expect(titles()).toEqual(['Дело']));
    await chooseSpace(user, 'Личное');
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Бета', 'Без названия']));
    expect(path(router)).toBe('/notes/w');
  });

  test('чужой или неизвестный адрес: заметка недоступна', async () => {
    await open('/notes/unknown');
    expect(await screen.findByRole('heading', { name: 'Заметка недоступна' })).toBeInTheDocument();
  });

  test('без спейсов предлагает создать первый', async () => {
    db.spaces.set([]);
    db.notes.set([]);
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/notes'] })} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Создать спейс' }));
    await user.type(await screen.findByRole('textbox', { name: 'Название' }), 'Первый{Enter}');
    expect(await screen.findByText('В этом спейсе пока нет заметок.')).toBeInTheDocument();
  });
});

describe('спейсы', () => {
  test('выбор запоминается в профиле один раз', async () => {
    const { updatePreferences } = await import('@launchtab/firebase');
    const { user } = await open();
    await chooseSpace(user, 'Работа');
    await waitFor(() => expect(titles()).toEqual(['Дело']));
    expect(updatePreferences).toHaveBeenCalledExactlyOnceWith(expect.anything(), { lastSpaceId: 'work' });
  });

  test('переименование и перемещение', async () => {
    const { user } = await open();
    await choose(user, 'Действия со спейсом «Личное»', 'Переименовать');
    const name = await screen.findByRole('textbox', { name: 'Название' });
    expect(name).toHaveAttribute('maxlength', '64');
    await user.clear(name);
    await user.type(name, 'Дом{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await choose(user, 'Действия со спейсом «Дом»', 'Ниже');
    await waitFor(() => expect(db.spaces.docs.map((space) => space.name)).toEqual(['Работа', 'Дом']));
  });

  test('удаление называет число заметок и публикаций и показывает соседний спейс', async () => {
    db.notes.set([
      note('a', 'Альфа', 'a0', 'home', { publishedAt: new Date() }),
      note('b', 'Бета', 'a1'),
      note('w', 'Дело', 'a0', 'work'),
    ]);
    const { router, user } = await open();
    await choose(user, 'Действия со спейсом «Личное»', 'Удалить');
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('2 заметки. Опубликовано: 1');
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(titles()).toEqual(['Дело']));
    await waitFor(() => expect(path(router)).toBe('/notes/w'));
  });
});

describe('заметки', () => {
  test('новая заметка открывается в конце спейса с курсором в названии', async () => {
    const { router, user } = await open();
    await user.click(within(list()).getByRole('button', { name: 'Новая заметка' }));
    await waitFor(() => expect(path(router)).toMatch(/^\/notes\/new/));
    const title = await titleField();
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute('placeholder', 'Без названия');

    await user.type(title, 'Планы{Enter} на год');
    await user.tab();
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Бета', 'Без названия', 'Планы на год']));
  });

  test('название сохраняется при переходе к другой заметке сразу после ввода', async () => {
    const { user } = await open('/notes/a');
    await user.type(await titleField(), ' 2');
    await user.click(within(list()).getByRole('link', { name: /Бета/ }));
    await waitFor(() => expect(db.notes.docs.find((item) => item.id === 'a')).toMatchObject({ title: 'Альфа 2' }));
    expect(await titleField()).toHaveValue('Бета');
  });

  test('перенос в другой спейс меняет один документ, адрес остаётся', async () => {
    const { router, user } = await open('/notes/a');
    await user.click(within(list()).getByRole('button', { name: 'Действия с заметкой «Альфа»' }));
    const submenu = await screen.findByRole('menuitem', { name: 'Переместить в спейс…' });
    act(() => submenu.focus());
    await user.keyboard('{ArrowRight}');
    act(() => screen.getByRole('menuitem', { name: 'Работа' }).focus());
    await user.keyboard('{Enter}');

    await waitFor(() => expect(titles()).toEqual(['Бета', 'Без названия']));
    expect(db.notes.update).toHaveBeenCalledOnce();
    expect(db.notes.docs.filter((item) => item.spaceId === 'work').map((item) => item.id)).toEqual(['w', 'a']);
    expect(path(router)).toBe('/notes/a');
    expect(await titleField()).toHaveValue('Альфа');
  });

  test('порядок меняется через меню', async () => {
    const { user } = await open();
    await choose(user, 'Действия с заметкой «Бета»', 'Выше');
    await waitFor(() => expect(titles()).toEqual(['Бета', 'Альфа', 'Без названия']));
  });

  test('закрытую от правок заметку нельзя переименовать, значки видны в списке', async () => {
    db.notes.set([note('a', 'Альфа', 'a0', 'home', { isLocked: true, publishedAt: new Date() })]);
    const { user } = await open('/notes/a');
    expect(within(list()).getByRole('img', { name: 'Закрыта от правок' })).toBeInTheDocument();
    expect(within(list()).getByRole('img', { name: 'Опубликована' })).toBeInTheDocument();
    const title = await titleField();
    await user.type(title, 'x');
    await user.tab();
    expect(title).toHaveValue('Альфа');
    expect(db.notes.update).not.toHaveBeenCalled();

    await user.click(within(list()).getByRole('button', { name: 'Действия с заметкой «Альфа»' }));
    const unlock = await screen.findByRole('menuitem', { name: 'Разрешить правки' });
    expect(screen.queryByRole('menuitem', { name: 'Переименовать' })).not.toBeInTheDocument();
    await user.click(unlock);
    await waitFor(() => expect(title).not.toHaveAttribute('readonly'));
  });

  test('удаление спрашивает подтверждение и открывает другую заметку', async () => {
    const { router, user } = await open('/notes/a');
    await choose(user, 'Действия с заметкой «Альфа»', 'Удалить');
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить заметку «Альфа»?' });
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(path(router)).toBe('/notes/b'));
    expect(titles()).toEqual(['Бета', 'Без названия']);
  });

  test('без сети удаление объясняет, почему недоступно', async () => {
    const { user } = await open();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await choose(user, 'Действия с заметкой «Альфа»', 'Удалить');
    expect(await screen.findByText(/нужна сеть/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('правки на двух устройствах', () => {
  async function conflict() {
    const { user } = await open('/notes/a');
    await waitFor(() => expect(useNoteStates.getState().a?.phase).toBe('ready'));
    act(() => {
      editNoteContent('a', () => document('моё'), 'Альфа');
      db.bodies.put('a', 'Альфа', document('чужое'));
    });
    return { user, dialog: await screen.findByRole('alertdialog', { name: 'У заметки «Альфа» две версии' }) };
  }

  test('окно показывает время другой версии, выбор можно отложить', async () => {
    const { user, dialog } = await conflict();
    expect(dialog).toHaveTextContent(/сохранена 1 января 1970/);
    const later = within(dialog).getByRole('button', { name: 'Решить позже' });
    await waitFor(() => expect(later).toHaveFocus());
    await user.click(later);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Выбрать версию' }));
    await user.click(await screen.findByRole('button', { name: 'Оставить мою' }));
    await waitFor(() => expect(db.bodies.notes.get('a')!.body.content).toEqual(document('моё')));
    expect(await screen.findByText('Сохранено')).toBeInTheDocument();
  });

  test('копия встаёт сразу после заметки, а в заметке остаётся другая версия', async () => {
    const { user, dialog } = await conflict();
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить мою копией' }));
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Альфа (копия)', 'Бета', 'Без названия']));
    const copyId = db.notes.docs.find((item) => item.title === 'Альфа (копия)')!.id;
    expect(db.bodies.notes.get(copyId)!.body.content).toEqual(document('моё'));
    expect(db.bodies.notes.get('a')!.body.content).toEqual(document('чужое'));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  test('правки удалённой заметки можно сохранить новой', async () => {
    const { user } = await open('/notes/a');
    await waitFor(() => expect(useNoteStates.getState().a?.phase).toBe('ready'));
    act(() => {
      editNoteContent('a', () => document('моё'), 'Альфа');
      db.bodies.remove('a');
      db.notes.remove(['a']);
    });
    const dialog = await screen.findByRole('alertdialog', { name: 'Заметку «Альфа» удалили' });
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить новой заметкой' }));
    await waitFor(() => expect(titles()).toEqual(['Бета', 'Без названия', 'Альфа']));
  });
});

describe('публикация', () => {
  const menu = 'Действия с заметкой «Альфа»';

  test('сначала уходят правки, потом доступны ссылка, обновление и снятие', async () => {
    const { publishNote } = await import('@launchtab/firebase');
    const { user } = await open('/notes/a');
    await waitFor(() => expect(useNoteStates.getState().a?.phase).toBe('ready'));
    act(() => editNoteContent('a', () => document('новое'), 'Альфа'));
    vi.mocked(publishNote).mockImplementationOnce(async (store, id) => {
      expect(db.bodies.notes.get(id)!.body.content).toEqual(document('новое'));
      await db.notes.update(store, id, { publishedAt: db.bodies.notes.get(id)!.body.updatedAt });
    });
    await choose(user, menu, 'Опубликовать…');
    const dialog = await screen.findByRole('dialog', { name: 'Опубликовать заметку' });
    expect(dialog).toHaveTextContent(/Секретные блоки в копию не попадают, а схемы попадают вместе с исходником/);
    await user.click(within(dialog).getByRole('button', { name: 'Опубликовать' }));

    expect(await within(dialog).findByRole('textbox', { name: 'Ссылка' })).toHaveValue(`${location.origin}/notes/a`);
    await user.click(within(dialog).getByRole('button', { name: 'Скопировать ссылку' }));
    expect(await navigator.clipboard.readText()).toBe(`${location.origin}/notes/a`);
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Есть неопубликованные правки')).not.toBeInTheDocument();

    act(() => editNoteContent('a', () => document('ещё'), 'Альфа'));
    expect(await screen.findByText('Есть неопубликованные правки')).toBeInTheDocument();
    await choose(user, menu, 'Публикация…');
    await user.click(await screen.findByRole('button', { name: 'Обновить публикацию' }));
    expect(await screen.findByText('Публикация обновлена')).toBeInTheDocument();
    expect(screen.queryByText('Есть неопубликованные правки')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Снять с публикации' }));
    expect(await screen.findByRole('button', { name: 'Опубликовать' })).toBeInTheDocument();
  });

  test('без сети и с несохранёнными правками не публикует', async () => {
    const { publishNote } = await import('@launchtab/firebase');
    const { user } = await open('/notes/a');
    await waitFor(() => expect(useNoteStates.getState().a?.phase).toBe('ready'));
    act(() => editNoteContent('a', () => document('новое'), 'Альфа'));
    db.bodies.save.mockRejectedValueOnce(new Error());
    await choose(user, menu, 'Опубликовать…');
    await user.click(await screen.findByRole('button', { name: 'Опубликовать' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Сначала нужно сохранить правки');

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('нужна сеть'));
    expect(publishNote).not.toHaveBeenCalled();
  });

  test('гость читает копию без входа и не может её править', async () => {
    const { getPublishedNote } = await import('@launchtab/firebase');
    vi.mocked(getPublishedNote).mockResolvedValueOnce({
      ...{ id: 'p', ownerId: 'boris', title: 'Справка', content: document('для всех'), schemaVersion: 1 },
      ...{ createdAt: new Date(0), updatedAt: new Date(2026, 11, 19) },
    });
    useAccount.setState({ user: null, store: null });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/notes/p'] })} />);
    expect(await screen.findByRole('heading', { name: 'Справка' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Опубликовано 19 декабря 2026 г.')).toBeInTheDocument();
    expect(await screen.findByText('для всех')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Название заметки' })).not.toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(window.document.querySelector('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  });
});
