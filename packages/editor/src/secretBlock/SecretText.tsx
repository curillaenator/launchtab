import { Button } from '@launchtab/ui/components/button';
import { Textarea } from '@launchtab/ui/components/textarea';
import { useEffect, useRef, useState } from 'react';
import type { SecretBlockLabels, SecretContent, SecretSession } from './context';

interface SecretTextProps {
  session: SecretSession;
  /** null у нового блока. */
  content: SecretContent | null;
  isEditable: boolean;
  labels: SecretBlockLabels;
  onChange: (content: SecretContent) => void;
}

/**
 * Единственное место, где есть расшифрованный текст. Компонент существует, только пока блок показан:
 * при скрытии и закрытии хранилища текст исчезает вместе с ним.
 */
export function SecretText({ session, content, isEditable, labels, onChange }: SecretTextProps) {
  const [text, setText] = useState<string | null>(content ? null : '');
  const [isDamaged, setIsDamaged] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  // Шифротекст, которому соответствует text
  const known = useRef<string | null>(null);
  const lastEdit = useRef(0);

  const iv = content?.iv;
  const ciphertext = content?.ciphertext;

  // Расшифровывает при показе и когда шифротекст изменился не отсюда, например пришёл с другого устройства
  useEffect(() => {
    if (!iv || !ciphertext || ciphertext === known.current) return;
    let isActual = true;
    session.decrypt({ iv, ciphertext }).then(
      (decrypted) => {
        if (!isActual) return;
        known.current = ciphertext;
        setText(decrypted);
        setIsDamaged(false);
      },
      () => isActual && setIsDamaged(true),
    );
    return () => {
      isActual = false;
    };
  }, [session, iv, ciphertext]);

  // Шифруется каждое изменение без задержки: закрытие хранилища не застанет несохранённый текст
  async function change(value: string) {
    setText(value);
    setIsCopied(false);
    lastEdit.current += 1;
    const edit = lastEdit.current;
    const encrypted = await session.encrypt(value);
    if (edit !== lastEdit.current) return;
    known.current = encrypted.ciphertext;
    onChange(encrypted);
  }

  // Поля нет, иначе новый текст затёр бы повреждённый секрет
  if (isDamaged) {
    return (
      <p role='alert' className='text-sm text-destructive'>
        {labels.damaged}
      </p>
    );
  }

  return (
    <>
      <Textarea
        aria-label={labels.text}
        aria-busy={text === null}
        className='bg-background font-mono'
        value={text ?? ''}
        readOnly={!isEditable || text === null}
        onChange={(event) => change(event.target.value)}
        // Проверка орфографии, перевод и расширения могут отправить текст на чужой сервер
        spellCheck={false}
        autoComplete='off'
        autoCorrect='off'
        autoCapitalize='off'
        translate='no'
        data-gramm='false'
      />
      <Button
        variant='outline'
        className='h-10 self-start'
        disabled={!text}
        onClick={async () => {
          await navigator.clipboard.writeText(text ?? '');
          setIsCopied(true);
        }}
      >
        {isCopied ? labels.copied : labels.copy}
      </Button>
    </>
  );
}
