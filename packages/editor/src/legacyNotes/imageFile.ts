import type { ImageFile } from '../images/context';

const DATA_URL = /^data:(image\/(?:png|jpeg|gif));base64,/;

/** Файл из data-адреса без пересжатия. null, если формат незнаком или файл повреждён. */
export function imageFromDataUrl(url: string): ImageFile | null {
  const [prefix, mimeType] = DATA_URL.exec(url) ?? [];
  if (!prefix) return null;
  let binary: string;
  try {
    binary = atob(url.slice(prefix.length));
  } catch {
    return null;
  }
  const data = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const size = readSize(data, mimeType!);
  return size && { mimeType: mimeType as ImageFile['mimeType'], data, width: size[0], height: size[1] };
}

type Size = [width: number, height: number];

function readSize(data: Uint8Array<ArrayBuffer>, mimeType: string): Size | null {
  const view = new DataView(data.buffer);
  const startsWith = (...bytes: number[]) => bytes.every((byte, index) => data[index] === byte);
  try {
    if (mimeType === 'image/png')
      return startsWith(0x89, 0x50, 0x4e, 0x47) ? [view.getUint32(16), view.getUint32(20)] : null;
    if (mimeType === 'image/gif')
      return startsWith(0x47, 0x49, 0x46) ? [view.getUint16(6, true), view.getUint16(8, true)] : null;
    return startsWith(0xff, 0xd8) ? readJpegSize(view) : null;
  } catch {
    // Файл обрывается раньше, чем указан размер
    return null;
  }
}

/** Размер лежит в первом блоке SOF. Остальные блоки пропускаются по их длине. */
function readJpegSize(view: DataView): Size | null {
  let offset = 2;
  while (view.getUint8(offset) === 0xff) {
    const marker = view.getUint8(offset + 1);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return [view.getUint16(offset + 7), view.getUint16(offset + 5)];
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}
