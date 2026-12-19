import { MAX_IMAGE_SIZE, type ImageFile } from './context';

const PREFIX = 'data:image/png;base64,';
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * PNG из data-адреса без единого изменения: draw.io хранит внутри исходник схемы, пересжатие его стёрло бы.
 * null, если это не PNG.
 */
export function pngFromDataUrl(url: string): ImageFile | null {
  if (!url.startsWith(PREFIX)) return null;
  let binary: string;
  try {
    binary = atob(url.slice(PREFIX.length));
  } catch {
    return null;
  }
  const data = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (data.length < 24 || SIGNATURE.some((byte, index) => data[index] !== byte)) return null;
  // Размер лежит в первом блоке файла
  const view = new DataView(data.buffer);
  return { mimeType: 'image/png', data, width: view.getUint32(16), height: view.getUint32(20) };
}

export function pngToDataUrl({ data }: ImageFile): string {
  let binary = '';
  // Частями: слишком длинный список аргументов браузер не примет
  for (let start = 0; start < data.length; start += 0x8000)
    binary += String.fromCharCode(...data.subarray(start, start + 0x8000));
  return PREFIX + btoa(binary);
}

export const fitsDatabase = ({ data }: ImageFile) => data.length <= MAX_IMAGE_SIZE;
