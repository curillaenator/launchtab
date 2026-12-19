import { Input } from '@launchtab/ui/components/input';
import { Label } from '@launchtab/ui/components/label';
import { useId, type ComponentProps } from 'react';

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  hint?: string;
  error?: string | null;
}

/** Поле с подписью, пояснением и ошибкой. Ошибка заменяет пояснение. */
export function Field({ label, hint, error, ...props }: FieldProps) {
  const id = useId();
  const note = error ?? hint;

  return (
    <div className='flex flex-col gap-2'>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className='h-10'
        aria-describedby={note && `${id}-note`}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {note && (
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
        >
          {note}
        </p>
      )}
    </div>
  );
}
