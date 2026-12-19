import { COLOR_SCHEMES, THEME_IDS, createTokens, type ColorScheme, type ThemeId } from './palette.ts';

function selector(id: ThemeId, scheme: ColorScheme): string {
  const theme = `[data-theme='${id}']`;
  // Второй селектор нужен образцам тем внутри страницы.
  return scheme === 'dark' ? `.dark${theme},\n.dark ${theme}` : theme;
}

/** Содержимое themes.css. */
export function createThemesCss(): string {
  const blocks = COLOR_SCHEMES.flatMap((scheme) =>
    THEME_IDS.map((id) => {
      const lines = Object.entries(createTokens(id, scheme)).map(
        ([name, [h, s, l]]) => `  --${name}: hsl(${h} ${s}% ${l}%);`,
      );
      return `${selector(id, scheme)} {\n${lines.join('\n')}\n}\n`;
    }),
  );

  return `/* Создано командой pnpm --filter @launchtab/ui generate:themes. Не править вручную. */\n\n${blocks.join('\n')}`;
}
