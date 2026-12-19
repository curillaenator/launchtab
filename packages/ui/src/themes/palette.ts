import { contrast, contrastOnOwnTint, type Hsl } from './contrast.ts';

export const THEME_IDS = ['classic', 'wine', 'yellow', 'radioactive', 'awesome', 'violet', 'sunset', 'mint'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const COLOR_SCHEMES = ['light', 'dark'] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];

/** Минимальный контраст текста (WCAG AA) и элементов интерфейса. */
export const TEXT_CONTRAST = 4.5;
const ELEMENT_CONTRAST = 3;
/** С этого контраста белый текст сохраняется за счёт небольшого затемнения основного цвета. */
const WHITE_TEXT_THRESHOLD = 4;

/** Основные цвета и оттенок серого из старого приложения. */
const THEMES: Record<ThemeId, { primary: Hsl; neutralHue: number }> = {
  classic: { primary: [220, 92, 57], neutralHue: 43 },
  wine: { primary: [332, 76, 34], neutralHue: 332 },
  yellow: { primary: [44, 97, 43], neutralHue: 50 },
  radioactive: { primary: [94, 92, 40], neutralHue: 266 },
  awesome: { primary: [346, 96, 56], neutralHue: 166 },
  violet: { primary: [263, 75, 56], neutralHue: 83 },
  sunset: { primary: [18, 100, 54], neutralHue: 198 },
  mint: { primary: [161, 62, 46], neutralHue: 161 },
};

const DANGER: Hsl = [4, 100, 46];
/** Прозрачность заливки кнопки destructive в shadcn. */
export const DESTRUCTIVE_TINT: Record<ColorScheme, number> = { light: 0.1, dark: 0.2 };
/** Тона текста, подсказок и заливок в заметках. Красный берётся из DANGER, акцентный из темы. */
const INFO: Hsl = [210, 90, 45];
const SUCCESS: Hsl = [140, 70, 36];
const WARNING: Hsl = [32, 95, 44];
const NEUTRAL_SATURATION = 6;
const WHITE: Hsl = [0, 0, 100];

/** Меняет светлоту шагами, пока цвет не пройдёт проверку. */
function adjustLightness([hue, saturation, start]: Hsl, step: 1 | -1, isAcceptable: (color: Hsl) => boolean): Hsl {
  for (let lightness = start; lightness >= 0 && lightness <= 100; lightness += step) {
    const color: Hsl = [hue, saturation, lightness];
    if (isAcceptable(color)) return color;
  }
  throw new Error(`Не удалось подобрать контраст для hsl(${hue} ${saturation}% ${start}%)`);
}

function ensureContrast(color: Hsl, backgrounds: Hsl[], minimum: number, step: 1 | -1): Hsl {
  return adjustLightness(color, step, (candidate) => backgrounds.every((bg) => contrast(candidate, bg) >= minimum));
}

export function createTokens(id: ThemeId, scheme: ColorScheme) {
  const { primary: brand, neutralHue } = THEMES[id];
  const neutral = (lightness: number): Hsl => [neutralHue, NEUTRAL_SATURATION, lightness];
  const isDark = scheme === 'dark';

  const background = isDark ? neutral(10) : WHITE;
  const surface = isDark ? neutral(13) : WHITE;
  const foreground = isDark ? neutral(92) : neutral(10);
  const muted = isDark ? neutral(20) : neutral(94);

  // В тёмном режиме тёмные цвета (wine) осветляются, иначе кнопка сливается с фоном.
  const visibleBrand = isDark ? ensureContrast(brand, [background, surface], ELEMENT_CONTRAST, 1) : brand;
  const hasWhiteText = contrast(WHITE, visibleBrand) >= WHITE_TEXT_THRESHOLD;
  const primary = hasWhiteText ? ensureContrast(visibleBrand, [WHITE], TEXT_CONTRAST, -1) : visibleBrand;
  const primaryForeground = hasWhiteText ? WHITE : neutral(10);

  const fill = ([hue]: Hsl): Hsl => (isDark ? [hue, 35, 20] : [hue, 75, 92]);
  const fills = {
    'fill-muted': muted,
    'fill-strong': isDark ? neutral(28) : neutral(87),
    'fill-info': fill(INFO),
    'fill-success': fill(SUCCESS),
    'fill-warning': fill(WARNING),
    'fill-danger': fill(DANGER),
  };
  // Любой цвет текста может попасть в ячейку с любой заливкой
  const tone = (color: Hsl) =>
    ensureContrast(color, [background, surface, ...Object.values(fills)], TEXT_CONTRAST, isDark ? 1 : -1);

  return {
    background,
    foreground,
    card: surface,
    'card-foreground': foreground,
    popover: surface,
    'popover-foreground': foreground,
    primary,
    'primary-foreground': primaryForeground,
    secondary: muted,
    'secondary-foreground': foreground,
    muted,
    'muted-foreground': ensureContrast(neutral(50), [background, surface, muted], TEXT_CONTRAST, isDark ? 1 : -1),
    accent: muted,
    'accent-foreground': foreground,
    destructive: adjustLightness(DANGER, isDark ? 1 : -1, (color) =>
      [background, surface].every((bg) => contrastOnOwnTint(color, bg, DESTRUCTIVE_TINT[scheme]) >= TEXT_CONTRAST),
    ),
    border: isDark ? neutral(24) : neutral(88),
    input: isDark ? neutral(30) : neutral(80),
    ring: primary,
    ...fills,
    'tone-muted': tone(neutral(50)),
    'tone-accent': tone(visibleBrand),
    'tone-info': tone(INFO),
    'tone-success': tone(SUCCESS),
    'tone-warning': tone(WARNING),
    'tone-danger': tone(DANGER),
  } satisfies Record<string, Hsl>;
}

export type ThemeTokens = ReturnType<typeof createTokens>;
