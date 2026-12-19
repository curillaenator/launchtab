import type { ContentNode } from './entities';

/** Узлы, которых не должно быть в опубликованной копии даже в зашифрованном виде. */
export const PRIVATE_NODE_TYPES: readonly string[] = ['secretBlock'];

/** Заменяет приватные узлы пустым абзацем: без замены родитель мог бы остаться пустым и нарушить схему. */
export function withoutPrivateNodes(node: ContentNode): ContentNode {
  if (node.type && PRIVATE_NODE_TYPES.includes(node.type)) return { type: 'paragraph' };
  return node.content ? { ...node, content: node.content.map(withoutPrivateNodes) } : node;
}

async function transform(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
}

export function compressContent(content: ContentNode): Promise<Uint8Array<ArrayBuffer>> {
  return transform(new TextEncoder().encode(JSON.stringify(content)), new CompressionStream('gzip'));
}

export async function decompressContent(data: Uint8Array<ArrayBuffer>): Promise<ContentNode> {
  return JSON.parse(new TextDecoder().decode(await transform(data, new DecompressionStream('gzip'))));
}
