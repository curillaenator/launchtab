import { MAX_IMAGE_SIZE, type ImageFile, type ImageMimeType } from './context';

const MAX_SIDE = 2000;
const QUALITIES = [0.85, 0.7, 0.55, 0.4];
/** Если не помогло и низкое качество, картинка уменьшается. */
const SHRINK = 0.75;

export type ImageProblem = 'unreadable' | 'gifTooLarge';

export class ImageError extends Error {
  readonly problem: ImageProblem;
  constructor(problem: ImageProblem) {
    super(problem);
    this.name = 'ImageError';
    this.problem = problem;
  }
}

async function decode(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth && image.naturalHeight) return image;
  } catch {
    // Ниже одна ошибка на все случаи
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new ImageError('unreadable');
}

function draw(image: HTMLImageElement, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, type: ImageMimeType, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

function hasTransparency(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 3; index < data.length; index += 4) if (data[index]! < 255) return true;
  return false;
}

/** Если браузер не умеет записывать WebP, toBlob молча возвращает PNG. */
async function chooseType(canvas: HTMLCanvasElement): Promise<ImageMimeType> {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 1;
  if ((await toBlob(sample, 'image/webp'))?.type === 'image/webp') return 'image/webp';
  return hasTransparency(canvas) ? 'image/png' : 'image/jpeg';
}

/**
 * Готовит файл к записи в базу: длинная сторона до 2000 px, размер до 1 000 000 байт.
 * Картинка перерисовывается, поэтому дата съёмки и координаты в неё не попадают.
 */
export async function prepareImage(file: Blob): Promise<ImageFile> {
  const image = await decode(file);
  const { naturalWidth: width, naturalHeight: height } = image;

  // Перерисовка оставила бы от анимации один кадр
  if (file.type === 'image/gif') {
    if (file.size > MAX_IMAGE_SIZE) throw new ImageError('gifTooLarge');
    return { mimeType: 'image/gif', data: new Uint8Array(await file.arrayBuffer()), width, height };
  }

  let canvas = draw(image, Math.min(1, MAX_SIDE / Math.max(width, height)));
  const mimeType = await chooseType(canvas);
  // У PNG нет качества: его остаётся только уменьшать
  const qualities = mimeType === 'image/png' ? [undefined] : QUALITIES;
  for (;;) {
    for (const quality of qualities) {
      const blob = await toBlob(canvas, mimeType, quality);
      if (!blob) throw new ImageError('unreadable');
      if (blob.size <= MAX_IMAGE_SIZE)
        return {
          mimeType,
          data: new Uint8Array(await blob.arrayBuffer()),
          width: canvas.width,
          height: canvas.height,
        };
    }
    canvas = draw(image, (canvas.width / width) * SHRINK);
  }
}
