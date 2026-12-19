import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import type { CalloutKind } from '../colors';
import { useLabels } from '../context';
import { CALLOUT_ICONS } from './calloutIcons';

export function CalloutView({ node }: ReactNodeViewProps) {
  const labels = useLabels();
  const kind = node.attrs.kind as CalloutKind;
  const Icon = CALLOUT_ICONS[kind];

  return (
    <NodeViewWrapper data-type='callout' data-kind={kind} role='note' aria-label={labels.calloutKinds[kind]}>
      <span contentEditable={false} className='select-none'>
        <Icon aria-hidden className='size-5' />
      </span>
      <NodeViewContent className='min-w-0 flex-1' />
    </NodeViewWrapper>
  );
}
