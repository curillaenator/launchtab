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
import { useSelectedSpace } from './data';

const db = vi.hoisted(() => ({}) as { spaces: Collection; notes: Collection });
type Collection = ReturnType<typeof import('@/test/fakeFirebase').fakeCollection>;

vi.mock('@launchtab/firebase', async () => {
  const { fakeCollection } = await import('@/test/fakeFirebase');
  const { orderAt } = await vi.importActual<typeof import('../../../packages/firebase/src/order')>(
    '../../../packages/firebase/src/order',
  );
  db.spaces = fakeCollection();
  db.notes = fakeCollection();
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
    createNote: vi.fn((store: UserStore, id: string, values: object) =>
      db.notes.create(store, id, { isLocked: false, publishedAt: null, ...values }),
    ),
    updateNote: db.notes.update,
    deleteNote: vi.fn(async (_: UserStore, id: string) => db.notes.remove([id])),
  };
});

const anna = { uid: 'anna', name: 'Анна', email: 'anna@example.com', photoUrl: null };
const note = (id: string, title: string, order: string, spaceId = 'home', values = {}) => ({
  ...{ id, title, order, spaceId, isLocked: false, publishedAt: null },
  ...values,
});

let isWide = true;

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
  vi.clearAllMocks();
  useAccount.setState({ user: anna, store: { uid: 'anna' } as UserStore, lastSpaceId: 'home', error: null });
});
afterEach(() => {
  act(() => {
    toast.dismiss();
    closeSubscriptions();
    forgetLastOpened();
    useSelectedSpace.setState({ spaceId: null });
  });
  vi.restoreAllMocks();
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
    expect(screen.getByRole('heading', { name: 'Заметка недоступна' })).toBeInTheDocument();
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
