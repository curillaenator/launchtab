const INTERNAL = /^\/notes\/[^/?#\s]+$/;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const HOST_WITH_PORT = /^[^/?#:]+:\d+(?:[/?#]|$)/;
const MAX_LENGTH = 8192;

/** Адрес, который можно сохранить и открыть, или null. Без протокола добавляется https. */
export function parseAddress(input: string): string | null {
  const text = input.trim();
  if (INTERNAL.test(text)) return text;
  if (text.startsWith('/')) return null;

  // У «localhost:3000» до двоеточия стоит имя, а не протокол
  const hasScheme = SCHEME.test(text) && !HOST_WITH_PORT.test(text);
  const address = hasScheme ? text : `https://${text}`;
  const url = URL.parse(address);
  const isAllowed = url && ['http:', 'https:'].includes(url.protocol) && url.hostname;
  return isAllowed && address.length <= MAX_LENGTH ? address : null;
}

export const isInternal = (address: string) => INTERNAL.test(address);

/** Домен без www. null для внутренних ссылок. */
export function getDomain(address: string): string | null {
  return (!isInternal(address) && URL.parse(address)?.hostname.replace(/^www\./, '')) || null;
}

/** Домен, о котором можно спросить внешний сервис: не локальное имя и не IP-адрес. */
export function getPublicDomain(address: string): string | null {
  const domain = getDomain(address);
  const isPublic = domain?.includes('.') && !/^[\d.]+$/.test(domain) && !domain.startsWith('[');
  return isPublic ? domain! : null;
}
