import { toast } from '@launchtab/ui/components/sonner';
import type { JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { LabelsContext } from './context';
import { openDocument } from './document';
import { createExtensions } from './extensions';
import { NoteImagesContext, type NoteImages } from './images/context';
import { DiagramDialog } from './images/DiagramDialog';
import { imageFiles, insertFiles, isOnlyImage } from './images/insertFiles';
import { SelectedLightbox } from './images/SelectedLightbox';
import { EDITOR_LABELS, type EditorLanguage } from './labels';
import { BlockTools } from './menu/BlockTools';
import { EmojiDialog } from './menu/EmojiDialog';
import type { DialogName, EditorUi } from './menu/insertItems';
import { AltDialog } from './menu/AltDialog';
import { LinkDialog } from './menu/LinkDialog';
import { LinkTools } from './menu/LinkTools';
import { NoteLinkDialog, type LinkedNote } from './menu/NoteLinkDialog';
import { Toolbar } from './menu/Toolbar';
import { SecretBlockContext, type SecretVault } from './secretBlock/context';
import { useKeyboardInset } from './useKeyboardInset';
import './editor.css';

export interface NoteEditorProps {
  /**
   * Содержимое, isEditable и language читаются один раз. Чтобы сменить любое из них, нужен другой key
   * и свежий документ из onChange: иначе редактор вернул бы тот, с которым открылся.
   */
  content: JSONContent;
  schemaVersion: number;
  isEditable: boolean;
  language: EditorLanguage;
  vault: SecretVault;
  images: NoteImages;
  /** Заметки, на которые можно сослаться. */
  notes?: LinkedNote[];
  /** Переход на страницу приложения без перезагрузки. */
  onNavigate: (path: string) => void;
  /** Вызывается при каждой правке. Документ собирается, только когда он нужен. */
  onChange?: (getContent: () => JSONContent) => void;
}

/** Почему редактор схем сейчас не открыть. */
function diagramProblem() {
  if (!navigator.onLine) return 'diagramNeedsNetwork';
  return window.matchMedia('(min-width: 48rem)').matches ? null : 'diagramNeedsWidth';
}

/** Сверху и снизу текст закрывают шапка и панели: курсор не должен оказаться под ними. */
const COVERED = { top: 136, bottom: 80, left: 0, right: 0 };

/** Редактор заметки и её просмотр. См. docs/specs/007-editor.md */
export function NoteEditor(props: NoteEditorProps) {
  const labels = EDITOR_LABELS[props.language];
  const [{ content, isSupported }] = useState(() => openDocument(props.content, props.schemaVersion));
  const isEditable = props.isEditable && isSupported;

  return (
    <LabelsContext value={labels}>
      {!isSupported && (
        <p role='alert' className='mb-4 rounded-lg bg-fill-warning p-3'>
          {labels.unsupported}
        </p>
      )}
      <EditorSurface {...props} content={content} isEditable={isEditable} />
    </LabelsContext>
  );
}

function EditorSurface({
  content,
  isEditable,
  language,
  vault,
  images,
  notes = [],
  onNavigate,
  onChange,
}: NoteEditorProps) {
  const labels = EDITOR_LABELS[language];
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [filesInWork, setFilesInWork] = useState(0);
  const [ui] = useState<EditorUi>(() => ({
    openDialog: (name) => {
      const problem = name === 'diagram' && diagramProblem();
      if (problem) toast.error(labels.image[problem]);
      else setDialog(name);
    },
    pickImages: () => fileInput.current?.click(),
  }));
  const [isActive, setIsActive] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toolbar = useRef<HTMLDivElement>(null);
  const blockTools = useRef<HTMLDivElement>(null);
  const secretContext = useMemo(() => ({ vault, labels: labels.secretBlock }), [vault, labels]);
  const [initialContent] = useState(content);
  useKeyboardInset();

  const editor = useEditor({
    extensions: createExtensions(labels, ui),
    content: initialContent,
    editable: isEditable,
    editorProps: {
      scrollThreshold: COVERED,
      scrollMargin: COVERED,
      attributes: { class: 'note-content', 'aria-label': labels.text, role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData);
        if (files.length === 0 || !isOnlyImage(event.clipboardData?.getData('text/html') ?? '')) return false;
        void addFiles(files);
        return true;
      },
      handleDrop: (view, event, _slice, isMoved) => {
        const files = imageFiles(event.dataTransfer);
        if (isMoved || files.length === 0) return false;
        event.preventDefault();
        void addFiles(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
      handleKeyDown: (_view, event) => {
        if (!event.altKey || event.key !== 'F10') return false;
        const panel = blockTools.current ?? toolbar.current;
        panel?.querySelector('button')?.focus();
        return true;
      },
    },
    onUpdate: (event) => {
      const { doc } = event.editor.state;
      onChange?.(() => doc.toJSON());
    },
  });

  async function addFiles(files: File[], position?: number) {
    setFilesInWork((count) => count + files.length);
    await insertFiles(editor, images, labels, files, position);
    setFilesInWork((count) => count - files.length);
  }

  /** При чтении ссылки открываются сразу, при правке с Cmd или Ctrl. */
  function openLink(event: MouseEvent) {
    const link = event.target instanceof Element && event.target.closest('a');
    const path = link && link.getAttribute('href');
    if (!path || !link.closest('.note-content')) return;
    const isModified = event.metaKey || event.ctrlKey;
    if (isEditable) {
      event.preventDefault();
      if (isModified) window.open(path, '_blank', 'noopener');
    } else if (path.startsWith('/') && !isModified) {
      event.preventDefault();
      onNavigate(path);
    }
  }

  const closeDialog = () => setDialog(null);

  return (
    <div
      className='note-editor'
      // Меню и окна лежат вне этого элемента, но их события React приходят сюда же
      onFocus={() => {
        clearTimeout(blurTimer.current);
        setIsActive(true);
      }}
      onBlur={() => {
        clearTimeout(blurTimer.current);
        blurTimer.current = setTimeout(() => setIsActive(false));
      }}
      onClick={openLink}
    >
      <NoteImagesContext value={images}>
        <SecretBlockContext value={secretContext}>
          {isEditable && <Toolbar ref={toolbar} editor={editor} ui={ui} />}
          <EditorContent editor={editor} />
          {isEditable && isActive && (
            <>
              <BlockTools ref={blockTools} editor={editor} ui={ui} onNavigate={onNavigate} />
              <LinkTools editor={editor} ui={ui} onNavigate={onNavigate} />
            </>
          )}
          {dialog === 'link' && <LinkDialog editor={editor} onClose={closeDialog} />}
          {dialog === 'noteLink' && <NoteLinkDialog editor={editor} onClose={closeDialog} notes={notes} />}
          {dialog === 'emoji' && <EmojiDialog editor={editor} onClose={closeDialog} language={language} />}
          {dialog === 'alt' && <AltDialog editor={editor} onClose={closeDialog} />}
          {dialog === 'lightbox' && <SelectedLightbox editor={editor} onClose={closeDialog} />}
          {dialog === 'diagram' && <DiagramDialog editor={editor} onClose={closeDialog} language={language} />}
        </SecretBlockContext>
      </NoteImagesContext>
      {isEditable && (
        <input
          ref={fileInput}
          type='file'
          accept='image/*'
          multiple
          hidden
          data-testid='image-files'
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            // Иначе тот же файл нельзя выбрать второй раз подряд
            event.target.value = '';
            void addFiles(files);
          }}
        />
      )}
      <p
        role='status'
        className='pointer-events-none sticky bottom-20 z-10 mx-auto w-fit rounded-lg bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md empty:hidden md:bottom-4'
      >
        {filesInWork > 0 && labels.image.preparing}
      </p>
    </div>
  );
}
