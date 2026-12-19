/** Цвет текста. В документе хранится имя, оттенок берётся из темы. */
export const TEXT_COLORS = ['muted', 'danger', 'success', 'warning', 'accent'] as const;
export type TextColor = (typeof TEXT_COLORS)[number];

/** Заливка ячеек таблицы. */
export const CELL_FILLS = ['muted', 'strong', 'info', 'success', 'warning', 'danger'] as const;
export type CellFill = (typeof CELL_FILLS)[number];

export const CALLOUT_KINDS = ['info', 'warning', 'success', 'error'] as const;
export type CalloutKind = (typeof CALLOUT_KINDS)[number];

/** Проверка атрибута при открытии документа. */
export const oneOf =
  <T extends string>(values: readonly T[], isOptional = false) =>
  (value: unknown) => {
    if (isOptional && value === null) return;
    if (!values.includes(value as T)) throw new RangeError(`Неизвестное значение: ${String(value)}`);
  };

/** Имя из разметки или null, если такого нет. */
export const pick = <T extends string>(values: readonly T[], value: string | null): T | null =>
  values.find((item) => item === value) ?? null;
