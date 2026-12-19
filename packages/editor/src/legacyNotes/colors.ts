import type { CellFill, TextColor } from '../colors';

type Rgb = [number, number, number];

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const chroma = (saturation / 100) * Math.min(lightness / 100, 1 - lightness / 100);
  const channel = (offset: number) => {
    const position = (offset + hue / 30) % 12;
    return 255 * (lightness / 100 - chroma * Math.max(-1, Math.min(position - 3, 9 - position, 1)));
  };
  return [channel(0), channel(8), channel(4)];
}

/** При копировании браузер переписывал hsl() в rgb(), поэтому цвета сравниваются числами. */
function parse(color: string): Rgb | null {
  const [a, b, c] = (color.match(/[\d.]+/g) ?? []).map(Number);
  if (a === undefined || b === undefined || c === undefined) return null;
  if (color.startsWith('hsl')) return hslToRgb(a, b, c);
  return color.startsWith('rgb') ? [a, b, c] : null;
}

const isClose = (one: Rgb, other: Rgb) => one.every((value, index) => Math.abs(value - other[index]!) <= 2);

/** Палитра панели старого редактора: danger[300], nika[600], orange[300]. */
const PALETTE: [Rgb, TextColor][] = [
  [hslToRgb(4, 100, 57.5), 'danger'],
  [hslToRgb(94, 92, 38.75), 'success'],
  [hslToRgb(18, 100, 63.5), 'warning'],
];
const VARIABLES: Record<string, TextColor> = {
  'var(--theme-neutral-300)': 'muted',
  'var(--theme-primary-300)': 'accent',
};
/** Обычный цвет текста. Белый в светлой теме нельзя было бы прочитать. */
const PLAIN = new Set(['inherit', '', '#ffffff', 'rgb(255, 255, 255)']);

/** Имя цвета, null для обычного текста, undefined для незнакомого. */
export function toTextColor(color: unknown): TextColor | null | undefined {
  if (color === null || color === undefined) return null;
  if (typeof color !== 'string') return undefined;
  if (PLAIN.has(color.toLowerCase())) return null;
  const rgb = parse(color);
  return VARIABLES[color] ?? (rgb ? PALETTE.find(([value]) => isClose(value, rgb))?.[1] : undefined);
}

const FILLS: Record<string, CellFill | null> = {
  transparent: null,
  'var(--theme-backgrounds-succes)': 'success',
  'var(--theme-backgrounds-warn)': 'warning',
  'var(--theme-backgrounds-error)': 'danger',
  'var(--theme-backgrounds-info)': 'info',
  'var(--theme-backgrounds-dark)': 'strong',
  'var(--theme-backgrounds-light)': 'muted',
};

export function toCellFill(value: unknown): CellFill | null | undefined {
  // Из-за ошибки старого редактора после копирования таблицы цвет лежит внутри объекта
  const color =
    typeof value === 'object' && value !== null ? (value as { backgroundColor?: unknown }).backgroundColor : value;
  if (color === null || color === undefined || color === '') return null;
  return typeof color === 'string' ? FILLS[color] : undefined;
}
