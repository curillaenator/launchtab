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

const db = vi.hoisted(() => ({}) as { groups: Collection; links: Collection });
type Collection = ReturnType<typeof import('@/test/fakeFirebase').fakeCollection>;

vi.mock('@launchtab/firebase', async () => {
  const { fakeCollection } = await import('@/test/fakeFirebase');
  const { orderAt } = await vi.importActual<typeof import('../../../packages/firebase/src/order')>(
    '../../../packages/firebase/src/order',
  );
  db.groups = fakeCollection();
  db.links = fakeCollection();
  let nextId = 1;
  return {
    orderAt,
    newId: () => `new${nextId++}`,
    watchLinkGroups: db.groups.watch,
    watchLinks: db.links.watch,
    createLinkGroup: db.groups.create,
    updateLinkGroup: db.groups.update,
    deleteLinkGroup: vi.fn(async (_: UserStore, id: string, linkIds: string[]) => {
      db.links.remove(linkIds);
      db.groups.remove([id]);
    }),
    createLink: db.links.create,
    updateLink: db.links.update,
    deleteLink: vi.fn(async (_: UserStore, id: string) => db.links.remove([id])),
    restoreLink: vi.fn(async (store: UserStore, link: { id: string }) => db.links.create(store, link.id, link)),
  };
});

const anna = { uid: 'anna', name: 'Анна', email: 'anna@example.com', photoUrl: null };
const group = (id: string, name: string, order: string) => ({ id, name, order });
const link = (id: string, title: string, order: string, groupId = 'home') => ({
  id,
  title,
  order,
  groupId,
  url: `https://${id}.example.com`,
  iconUrl: null,
  createdAt: new Date(1),
});

beforeEach(async () => {
  await import('@launchtab/firebase');
  usePreferences.setState({ language: 'ru', mode: 'light' });
  db.groups.set([group('home', 'Главная', 'a0'), group('work', 'Работа', 'a1'), group('fun', 'Отдых', 'a2')]);
  db.links.set([
    link('a', 'Альфа', 'a0'),
    link('b', 'Бета', 'a1'),
    link('c', 'Гамма', 'a2'),
    link('w', 'Дело', 'a0', 'work'),
  ]);
  vi.clearAllMocks();
  useAccount.setState({ user: anna, store: { uid: 'anna' } as UserStore, error: null });
});
afterEach(() => {
  act(() => {
    toast.dismiss();
    closeSubscriptions();
    forgetLastOpened();
  });
});

async function open() {
  const router = createMemoryRouter(routes);
  render(<RouterProvider router={router} />);
  await screen.findByRole('navigation', { name: 'Группы ссылок' });
  return userEvent.setup();
}

const groupNames = () =>
  within(screen.getByRole('navigation', { name: 'Группы ссылок' }))
    .getAllByRole('button')
    .filter((button) => !button.hasAttribute('aria-label'))
    .map((button) => button.textContent);
const titles = () => screen.queryAllByRole('link').flatMap((item) => item.getAttribute('title') ?? []);
const selectedGroup = () => document.querySelector('[aria-current=true]')?.textContent;

async function choose(user: ReturnType<typeof userEvent.setup>, menu: string, item: string) {
  await user.click(screen.getByRole('button', { name: menu }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
}

describe('состояния', () => {
  test('гость видит приглашение, при проверке входа видны заглушки', () => {
    useAccount.setState({ user: undefined, store: null });
    render(<RouterProvider router={createMemoryRouter(routes)} />);
    expect(screen.getByRole('status', { name: 'Загрузка' })).toBeInTheDocument();

    act(() => useAccount.setState({ user: null }));
    expect(screen.getByRole('heading', { name: 'Ваша стартовая страница' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Войти через Google' })).toBeInTheDocument();
    expect(db.links.watch).not.toHaveBeenCalled();
  });

  test('без групп предлагает создать первую', async () => {
    db.groups.set([]);
    db.links.set([]);
    render(<RouterProvider router={createMemoryRouter(routes)} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Создать группу' }));
    await user.type(await screen.findByRole('textbox', { name: 'Название' }), '  Первая {Enter}');

    expect(await screen.findByText('В этой группе пока нет ссылок.')).toBeInTheDocument();
    expect(selectedGroup()).toBe('Первая');
  });

  test('ошибку чтения можно повторить', async () => {
    db.links.watch.mockImplementationOnce(((_: UserStore, __: unknown, onError: (error: Error) => void) => {
      onError(new Error('denied'));
      return () => {};
    }) as never);
    render(<RouterProvider router={createMemoryRouter(routes)} />);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Повторить' }));
    expect(await screen.findByRole('link', { name: /Альфа/ })).toBeInTheDocument();
  });

  test('отклонённая правка сообщает об ошибке', async () => {
    const user = await open();
    db.links.update.mockRejectedValueOnce(new Error('denied'));
    await choose(user, 'Действия со ссылкой «Альфа»', 'Переместить правее');
    expect(await screen.findByText(/Сервер не принял изменение/)).toBeInTheDocument();
  });
});

describe('группы', () => {
  test('выбранная группа запоминается, удалённая заменяется первой', async () => {
    const user = await open();
    expect(selectedGroup()).toBe('Главная');
    await user.click(screen.getByRole('button', { name: 'Работа' }));
    expect(titles()).toEqual(['Дело']);
    expect(useLastOpened.getState().linkGroupId).toBe('work');

    db.groups.set([group('home', 'Главная', 'a0')]);
    await waitFor(() => expect(selectedGroup()).toBe('Главная'));
  });

  test('новая группа встаёт в конец и выбирается, пустое имя не принимается', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Новая группа' }));
    const name = await screen.findByRole('textbox', { name: 'Название' });
    expect(name).toHaveAttribute('maxlength', '40');
    await user.type(name, '   {Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Введите название');

    await user.type(name, 'Учёба{Enter}');
    await waitFor(() => expect(groupNames()).toEqual(['Главная', 'Работа', 'Отдых', 'Учёба']));
    expect(selectedGroup()).toBe('Учёба');
  });

  test('переименование и перемещение меняют один документ', async () => {
    const user = await open();
    await choose(user, 'Действия с группой «Главная»', 'Переименовать');
    const name = await screen.findByRole('textbox', { name: 'Название' });
    await user.clear(name);
    await user.type(name, 'Дом{Enter}');
    await waitFor(() => expect(groupNames()).toEqual(['Дом', 'Работа', 'Отдых']));

    await choose(user, 'Действия с группой «Дом»', 'Переместить правее');
    await waitFor(() => expect(groupNames()).toEqual(['Работа', 'Дом', 'Отдых']));
    expect(db.groups.update.mock.calls.map(([, id]) => id)).toEqual(['home', 'home']);
  });

  test('удаление называет число ссылок, удаляет их и выбирает соседнюю группу', async () => {
    const user = await open();
    await choose(user, 'Действия с группой «Главная»', 'Удалить');
    const dialog = await screen.findByRole('alertdialog', { name: 'Удалить группу «Главная»?' });
    expect(dialog).toHaveTextContent('3 ссылки');
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => expect(selectedGroup()).toBe('Работа'));
    expect(db.links.docs.map((item) => item.id)).toEqual(['w']);
  });
});

describe('ссылки', () => {
  test('новая ссылка: адрес проверяется, название подставляется из домена', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Добавить ссылку' }));
    const address = await screen.findByRole('textbox', { name: 'Адрес' });
    await user.type(address, 'javascript:alert(1){Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Нужен адрес сайта');
    expect(db.links.create).not.toHaveBeenCalled();

    await user.clear(address);
    await user.type(address, 'www.github.com{Enter}');
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Бета', 'Гамма', 'github.com']));
    expect(db.links.docs.at(-1)).toMatchObject({ url: 'https://www.github.com', groupId: 'home', iconUrl: null });
  });

  test('логотип выбирается из найденных, при сбое поиска ссылка всё равно сохраняется', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const user = await open();
    await choose(user, 'Действия со ссылкой «Альфа»', 'Изменить');
    await user.click(await screen.findByRole('button', { name: 'Логотип' }));
    const query = screen.getByRole('searchbox', { name: 'Какой логотип найти' });
    expect(query).toHaveValue('example');
    await user.type(query, '{Enter}');
    expect(await screen.findByText(/Поиск сейчас не отвечает/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(db.links.update).toHaveBeenCalledOnce());
    expect(db.links.docs[0]).toMatchObject({ iconUrl: null });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fetch.mockResolvedValue(Response.json({ icons: ['logos:example'] }));
    await choose(user, 'Действия со ссылкой «Альфа»', 'Изменить');
    await user.click(await screen.findByRole('button', { name: 'Логотип' }));
    await user.click(screen.getByRole('button', { name: 'Найти' }));
    await user.click(await screen.findByRole('button', { name: 'example' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    const iconUrl = 'https://api.iconify.design/logos/example.svg';
    await waitFor(() => expect(db.links.docs.find((item) => item.id === 'a')).toMatchObject({ iconUrl }));
    vi.unstubAllGlobals();
  });

  test('своя иконка не по https отклоняется', async () => {
    const user = await open();
    await choose(user, 'Действия со ссылкой «Альфа»', 'Изменить');
    await user.click(await screen.findByRole('button', { name: 'Свой адрес' }));
    await user.type(screen.getByRole('textbox', { name: 'Адрес картинки' }), 'http://example.com/a.png{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('начинается с https://');
    expect(db.links.update).not.toHaveBeenCalled();
  });

  test('правка со сменой группы переносит ссылку в её конец', async () => {
    const user = await open();
    await choose(user, 'Действия со ссылкой «Бета»', 'Изменить');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Группа' }), 'Работа');
    const title = screen.getByRole('textbox', { name: 'Название' });
    await user.clear(title);
    await user.type(title, 'Бета 2{Enter}');

    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Гамма']));
    await user.click(screen.getByRole('button', { name: 'Работа' }));
    expect(titles()).toEqual(['Дело', 'Бета 2']);
    expect(db.links.update).toHaveBeenCalledOnce();
  });

  test('меню переставляет ссылку, крайние пункты недоступны', async () => {
    const user = await open();
    await choose(user, 'Действия со ссылкой «Гамма»', 'Переместить левее');
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Гамма', 'Бета']));
    await choose(user, 'Действия со ссылкой «Альфа»', 'Переместить правее');
    await waitFor(() => expect(titles()).toEqual(['Гамма', 'Альфа', 'Бета']));
    expect(db.links.update).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: 'Действия со ссылкой «Гамма»' }));
    expect(await screen.findByRole('menuitem', { name: 'Переместить левее' })).toHaveAttribute('aria-disabled', 'true');
  });

  test('с клавиатуры ссылку можно перенести в другую группу', async () => {
    const user = await open();
    act(() => screen.getByRole('button', { name: 'Действия со ссылкой «Альфа»' }).focus());
    await user.keyboard('{Enter}');
    const submenu = await screen.findByRole('menuitem', { name: 'Переместить в…' });
    act(() => submenu.focus());
    await user.keyboard('{ArrowRight}');
    act(() => within(document.body).getByRole('menuitem', { name: 'Работа' }).focus());
    await user.keyboard('{Enter}');

    await waitFor(() => expect(titles()).toEqual(['Бета', 'Гамма']));
    expect(db.links.docs.find((item) => item.id === 'a')).toMatchObject({ groupId: 'work' });
  });

  test('правая кнопка мыши открывает то же меню', async () => {
    const user = await open();
    await user.pointer({ keys: '[MouseRight]', target: screen.getByRole('link', { name: /Бета/ }) });
    expect(await screen.findByRole('menuitem', { name: 'Изменить' })).toBeInTheDocument();
  });

  test('«Отменить» возвращает ссылку на прежнее место', async () => {
    const user = await open();
    const before = db.links.docs.find((item) => item.id === 'b');
    await choose(user, 'Действия со ссылкой «Бета»', 'Удалить');
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Гамма']));

    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    await waitFor(() => expect(titles()).toEqual(['Альфа', 'Бета', 'Гамма']));
    expect(db.links.docs.find((item) => item.id === 'b')).toMatchObject(before!);
  });

  test('если группа уже удалена, отмена объясняет, почему она невозможна', async () => {
    const user = await open();
    await choose(user, 'Действия со ссылкой «Бета»', 'Удалить');
    const undo = await screen.findByRole('button', { name: 'Отменить' });
    db.groups.set([group('work', 'Работа', 'a1')]);
    await waitFor(() => expect(selectedGroup()).toBe('Работа'));
    await user.click(undo);
    expect(await screen.findByText(/вернуть ссылку некуда/)).toBeInTheDocument();
    expect(db.links.docs.some((item) => item.id === 'b')).toBe(false);
  });

  test('ссылка без группы видна в конце первой', async () => {
    db.links.set([link('lost', 'Потерянная', 'Zz', 'deleted'), link('a', 'Альфа', 'a0')]);
    await open();
    expect(titles()).toEqual(['Альфа', 'Потерянная']);
  });
});
