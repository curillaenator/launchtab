import { Input } from '@launchtab/ui/components/input';
import { NodeSelection } from '@tiptap/pm/state';
import { useState } from 'react';
import { useLabels } from '../context';
import { insertBlock } from '../insertBlock';
import { EditorDialog, type DialogProps } from './EditorDialog';

export interface LinkedNote {
  id: string;
  title: string;
}

/** Выбор заметки. Если выделена ссылка на заметку, меняет её, иначе вставляет новую. */
export function NoteLinkDialog({ editor, onClose, notes }: DialogProps & { notes: LinkedNote[] }) {
  const labels = useLabels().noteLink;
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const found = notes.filter(({ title }) => (title || labels.untitled).toLowerCase().includes(search));

  function choose({ id, title }: LinkedNote) {
    const { selection, schema } = editor.state;
    const node = schema.nodes.noteLink!.create({ noteId: id }, schema.text(title || labels.untitled));
    const isReplacing = selection instanceof NodeSelection && selection.node.type.name === 'noteLink';
    if (isReplacing) editor.view.dispatch(editor.state.tr.replaceSelectionWith(node));
    else editor.commands.command(insertBlock(() => node));
  }

  return (
    <EditorDialog editor={editor} title={labels.title} onClose={onClose}>
      {(close) => (
        <>
          <Input
            className='h-10'
            type='search'
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <ul className='-mx-1 flex max-h-72 flex-col overflow-y-auto p-1'>
            {found.map((note) => (
              <li key={note.id}>
                <button
                  type='button'
                  className='min-h-10 w-full rounded-lg px-2 py-1.5 text-left break-words outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50'
                  onClick={() => {
                    choose(note);
                    close();
                  }}
                >
                  {note.title || labels.untitled}
                </button>
              </li>
            ))}
            {found.length === 0 && <li className='p-2 text-muted-foreground'>{labels.empty}</li>}
          </ul>
        </>
      )}
    </EditorDialog>
  );
}
