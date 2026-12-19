import emojis from 'emojibase-data/en/compact.json';
import shortcodes from 'emojibase-data/en/shortcodes/github.json';

/** Три имени старого редактора, которых нет в общем списке. Значки взяты те, что он показывал. */
const OWN: Record<string, string> = { red_star: '💥', green_star: '✳️', blue_star: '🌠' };

let symbols: Map<string, string> | undefined;

function load() {
  const byCode = new Map(emojis.map(({ hexcode, unicode }) => [hexcode, unicode]));
  const byName = new Map(Object.entries(OWN));
  for (const [code, names] of Object.entries(shortcodes)) {
    const symbol = byCode.get(code);
    if (symbol) for (const name of [names].flat()) byName.set(name, symbol);
  }
  return byName;
}

/** Старый узел хранил имя, например «:smile:». */
export function toEmoji(shortName: unknown): string | undefined {
  symbols ??= load();
  return symbols.get(String(shortName).replaceAll(':', ''));
}
