const SCHEMES = ['http:', 'https:', 'mailto:', 'tel:'];
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** Адрес, который можно хранить в документе: разрешённая схема или страница этого сайта. */
export function isAllowedHref(href: unknown): href is string {
  if (typeof href !== 'string') return false;
  // Браузер выбрасывает пробелы и управляющие символы: «java\nscript:» сработал бы как обычный адрес
  const compact = href.replace(/[\p{Cc}\s]/gu, '');
  const scheme = SCHEME.exec(compact)?.[0].toLowerCase();
  if (scheme) return SCHEMES.includes(scheme);
  return compact.startsWith('/') && !/^\/[/\\]/.test(compact);
}

/** Приводит введённое к адресу ссылки. null, если это не адрес. */
export function toHref(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  // «localhost:3000» похоже на схему, но это адрес с портом
  const hasPort = /^[\w.-]+:\d+(\/|$)/.test(value);
  if ((SCHEME.test(value) && !hasPort) || value.startsWith('/')) return isAllowedHref(value) ? value : null;
  if (/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(value)) return `mailto:${value}`;

  const href = `https://${value}`;
  if (/\s/.test(value) || !URL.canParse(href)) return null;
  const { hostname } = new URL(href);
  return hostname.includes('.') || hostname === 'localhost' ? href : null;
}
