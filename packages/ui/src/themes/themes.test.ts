import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contrast, contrastOnOwnTint } from './contrast.ts';
import { createThemesCss } from './css.ts';
import {
  COLOR_SCHEMES,
  DESTRUCTIVE_TINT,
  TEXT_CONTRAST,
  THEME_IDS,
  createTokens,
  type ThemeTokens,
} from './palette.ts';

const TEXT_PAIRS: [text: keyof ThemeTokens, background: keyof ThemeTokens][] = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['muted-foreground', 'muted'],
  ['destructive', 'background'],
  ['destructive', 'card'],
];

test('функция контраста совпадает с эталонными значениями WCAG', () => {
  expect(contrast([0, 0, 0], [0, 0, 100])).toBeCloseTo(21, 5);
  expect(contrast([0, 0, 100], [0, 0, 100])).toBe(1);
  // #777 на белом: известное значение 4,48
  expect(contrast([0, 0, 46.667], [0, 0, 100])).toBeCloseTo(4.48, 2);
});

describe.each(THEME_IDS)('тема %s', (id) => {
  test.each(COLOR_SCHEMES)('текст читается в режиме %s', (scheme) => {
    const tokens = createTokens(id, scheme);
    const unreadable = TEXT_PAIRS.map(([text, background]) => ({
      pair: `${text} / ${background}`,
      ratio: contrast(tokens[text], tokens[background]),
    })).filter(({ ratio }) => ratio < TEXT_CONTRAST);

    expect(unreadable).toEqual([]);
    expect(contrastOnOwnTint(tokens.destructive, tokens.background, DESTRUCTIVE_TINT[scheme])).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
  });

  test.each(COLOR_SCHEMES)('кнопка видна на фоне в режиме %s', (scheme) => {
    const { primary, background } = createTokens(id, scheme);
    // Светлые цвета (yellow, mint) на белом держатся на тёмной подписи, поэтому порог ниже.
    expect(contrast(primary, background)).toBeGreaterThan(scheme === 'dark' ? 3 : 2);
  });
});

test('themes.css соответствует палитре', () => {
  expect(readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8')).toBe(createThemesCss());
});
