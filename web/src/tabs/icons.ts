import { getPublicDomain } from './address';

const ICONIFY = 'https://api.iconify.design';
/** Наборы с цветными логотипами, в порядке предпочтения. */
const LOGO_SETS = ['logos', 'thesvg-color', 'selfhst', 'skill-icons', 'devicon'];
const MAX_RESULTS = 32;
const TIMEOUT = 8000;

/** Значок сайта. Google узнаёт только домен. null, если спрашивать о домене нельзя или незачем. */
export function getFaviconUrl(address: string): string | null {
  const domain = getPublicDomain(address);
  if (!domain) return null;
  const params = new URLSearchParams({
    client: 'SOCIAL',
    type: 'FAVICON',
    fallback_opts: 'TYPE,SIZE,URL',
    url: `https://${domain}`,
    size: '128',
  });
  return `https://t1.gstatic.com/faviconV2?${params}`;
}

/** Когда значка нет, Google отвечает ошибкой 404 с глобусом 16×16, и браузер его показывает. */
export const MISSING_FAVICON_SIZE = 16;

export interface Logo {
  name: string;
  url: string;
}

export const isLogoUrl = (url: string) => url.startsWith(`${ICONIFY}/`);

export async function searchLogos(query: string): Promise<Logo[]> {
  const params = new URLSearchParams({ query, prefixes: LOGO_SETS.join(','), limit: String(MAX_RESULTS) });
  const response = await fetch(`${ICONIFY}/search?${params}`, {
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`Iconify: ${response.status}`);
  const { icons } = (await response.json()) as { icons: string[] };
  return icons.map((id) => {
    const [prefix, name] = id.split(':');
    return { name: name!, url: `${ICONIFY}/${prefix}/${name}.svg` };
  });
}

/** Что искать для адреса: «github» для gist.github.com, «bbc» для bbc.co.uk. Названия по-русски Iconify не находит. */
export function getLogoQuery(address: string): string {
  const parts = getPublicDomain(address)?.split('.').slice(0, -1) ?? [];
  const last = parts.at(-1) ?? '';
  return (last.length <= 3 && parts.at(-2)) || last;
}

/** Своя картинка: только https, иначе браузер заблокирует её на странице. */
export const isIconAddress = (text: string) => URL.parse(text)?.protocol === 'https:' && /^https:\/\//i.test(text);

export const ICON_MODES = ['auto', 'logo', 'custom'] as const;
export type IconMode = (typeof ICON_MODES)[number];

export interface IconChoice {
  mode: IconMode;
  /** Выбранный логотип или свой адрес. Каждый хранится отдельно, чтобы переключение ничего не стирало. */
  logoUrl: string;
  customUrl: string;
}
