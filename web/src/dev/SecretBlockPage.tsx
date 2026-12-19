import { NoteEditor } from '@launchtab/editor';
import { SCHEMA_VERSION } from '@launchtab/editor/schema-version';
import { useState } from 'react';
import { usePreferences } from '@/preferences/store';
import { createNoteImages } from '@/notes/noteImages';
import { secretVault } from '@/vault/secretVault';

/** Картинки этой страницы живут только в памяти. */
const images = createNoteImages({ loadOne: async () => null, save: () => crypto.randomUUID() });

const CONTENT = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Текст до секрета' }] }],
};

/** Редактор без базы: рядом виден документ, который ушёл бы на сервер. Есть только в pnpm dev. */
export default function SecretBlockPage() {
  const language = usePreferences((state) => state.language);
  const [content, setContent] = useState<object>(CONTENT);

  return (
    <div className='mx-auto flex max-w-3xl flex-col gap-4'>
      <h1 className='text-2xl font-semibold'>SecretBlock</h1>
      <NoteEditor
        content={CONTENT}
        schemaVersion={SCHEMA_VERSION}
        isEditable
        language={language}
        vault={secretVault}
        images={images}
        onNavigate={() => {}}
        onChange={(getContent) => setContent(getContent())}
      />
      <pre data-testid='json' className='overflow-x-auto rounded-lg bg-muted p-4 text-xs'>
        {JSON.stringify(content, null, 2)}
      </pre>
    </div>
  );
}
