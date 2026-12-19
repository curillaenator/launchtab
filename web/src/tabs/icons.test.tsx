import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { getFaviconUrl, getLogoQuery, isIconAddress, searchLogos } from './icons';
import { LinkIcon } from './LinkIcon';

afterEach(() => vi.unstubAllGlobals());

const link = { title: 'Почта', url: 'https://mail.example.com/u/0?secret=1#x', iconUrl: null };
const image = (container: HTMLElement) => container.querySelector('img');
const load = (element: HTMLImageElement, naturalWidth: number) => {
  Object.defineProperty(element, 'naturalWidth', { value: naturalWidth });
  fireEvent.load(element);
};

test('Google узнаёт только домен', () => {
  const url = new URL(getFaviconUrl(link.url)!);
  expect(url.searchParams.get('url')).toBe('https://mail.example.com');
  expect(url.href).not.toMatch(/secret|u\/0/);
});

test('для локальных адресов и заметок значок не запрашивается, видна буква', () => {
  for (const url of ['http://localhost:3000', 'http://192.168.0.1', 'http://nas', '/notes/abc']) {
    const { container, unmount } = render(<LinkIcon link={{ ...link, url }} />);
    expect(image(container)).toBeNull();
    expect(container).toHaveTextContent('П');
    unmount();
  }
});

test('сначала выбранная иконка, затем значок сайта, затем буква', () => {
  const { container } = render(<LinkIcon link={{ ...link, iconUrl: 'https://example.com/a.png' }} />);
  expect(image(container)).toHaveAttribute('src', 'https://example.com/a.png');
  expect(image(container)).toHaveAttribute('referrerpolicy', 'no-referrer');
  fireEvent.error(image(container)!);
  expect(image(container)!.src).toContain('gstatic.com');
  load(image(container)!, 16);
  expect(image(container)).toBeNull();
  expect(container).toHaveTextContent('П');
});

test('своя маленькая иконка и настоящий значок остаются', () => {
  const own = render(<LinkIcon link={{ ...link, iconUrl: 'https://example.com/a.png' }} />);
  load(image(own.container)!, 16);
  expect(image(own.container)).toBeInTheDocument();
  const favicon = render(<LinkIcon link={link} />);
  load(image(favicon.container)!, 128);
  expect(image(favicon.container)).toBeInTheDocument();
});

test.each([
  ['https://gist.github.com', 'github'],
  ['https://bbc.co.uk', 'bbc'],
  ['https://x.com', 'x'],
  ['http://localhost:3000', ''],
  ['', ''],
])('для %s ищется «%s»', (address, query) => {
  expect(getLogoQuery(address)).toBe(query);
});

test('поиск отправляет только запрос и возвращает адреса картинок', async () => {
  const fetch = vi.fn(async () => Response.json({ icons: ['logos:github-icon', 'devicon:github'] }));
  vi.stubGlobal('fetch', fetch);
  expect(await searchLogos('git hub')).toEqual([
    { name: 'github-icon', url: 'https://api.iconify.design/logos/github-icon.svg' },
    { name: 'github', url: 'https://api.iconify.design/devicon/github.svg' },
  ]);
  const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit];
  expect([...new URL(url).searchParams.keys()]).toEqual(['query', 'prefixes', 'limit']);
  expect(options).toMatchObject({ referrerPolicy: 'no-referrer', credentials: 'omit' });

  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(searchLogos('git')).rejects.toThrow('503');
});

test('своя иконка принимается только по https', () => {
  expect(isIconAddress('https://example.com/a.png')).toBe(true);
  for (const text of ['http://example.com/a.png', 'data:image/png;base64,AA', 'javascript:1', 'a.png'])
    expect(isIconAddress(text)).toBe(false);
});
