import type { CompactEmoji } from 'emojibase';

export interface Emoji {
  symbol: string;
  label: string;
  words: string;
  group: number;
}

/** Служебные символы: заготовки тонов кожи и буквы флагов. */
const COMPONENT_GROUP = 2;

/** Список грузится при первом открытии окна. Искать можно на обоих языках. */
export async function loadEmojis(language: 'ru' | 'en') {
  const [ru, en] = await Promise.all([
    import('emojibase-data/ru/compact.json'),
    import('emojibase-data/en/compact.json'),
  ]);
  return mergeEmojis(language === 'ru' ? [ru.default, en.default] : [en.default, ru.default]);
}

function mergeEmojis([main, other]: [CompactEmoji[], CompactEmoji[]]): Emoji[] {
  const words = (emoji: CompactEmoji | undefined) => [emoji?.label, ...(emoji?.tags ?? [])].join(' ').toLowerCase();
  const others = new Map(other.map((emoji) => [emoji.hexcode, emoji]));
  return main.flatMap((emoji) =>
    emoji.group === undefined || emoji.group === COMPONENT_GROUP
      ? []
      : [
          {
            symbol: emoji.unicode,
            label: emoji.label,
            words: `${words(emoji)} ${words(others.get(emoji.hexcode))}`,
            group: emoji.group,
          },
        ],
  );
}
