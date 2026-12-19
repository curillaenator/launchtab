/** Цвет HSL: тон 0–360, насыщенность и светлота 0–100. */
export type Hsl = readonly [hue: number, saturation: number, lightness: number];

type Rgb = readonly [r: number, g: number, b: number];

function toRgb([hue, saturation, lightness]: Hsl): Rgb {
  const s = saturation / 100;
  const l = lightness / 100;
  const amplitude = s * Math.min(l, 1 - l);

  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    return l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };

  return [channel(0), channel(8), channel(4)];
}

function luminance([r, g, b]: Rgb): number {
  const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function rgbContrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Контраст двух цветов по WCAG 2, от 1 до 21. */
export function contrast(a: Hsl, b: Hsl): number {
  return rgbContrast(toRgb(a), toRgb(b));
}

/** Контраст цвета с его же полупрозрачной заливкой поверх фона: так выглядит кнопка destructive. */
export function contrastOnOwnTint(color: Hsl, background: Hsl, opacity: number): number {
  const [text, base] = [toRgb(color), toRgb(background)];
  const blend = (i: 0 | 1 | 2) => text[i] * opacity + base[i] * (1 - opacity);
  return rgbContrast(text, [blend(0), blend(1), blend(2)]);
}
