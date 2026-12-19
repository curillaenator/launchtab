import { Button } from '@launchtab/ui/components/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@launchtab/ui/components/sheet';
import { ToggleGroup, ToggleGroupItem } from '@launchtab/ui/components/toggle-group';
import { THEME_IDS } from '@launchtab/ui/themes';
import { useId, useState, type ReactNode } from 'react';
import { AccountSection } from '@/account/AccountSection';
import SettingsIcon from '@/assets/icons/settings.svg?react';
import { LANGUAGE_NAMES } from '@/i18n/dictionary';
import { useDictionary } from '@/i18n/useDictionary';
import { BACKGROUNDS, LANGUAGES, MODES, usePreferences } from '@/preferences/store';
import { VaultSection } from '@/vault/VaultSection';

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  renderOption: (option: T) => ReactNode;
}

function Choice<T extends string>({ label, options, value, onChange, renderOption }: ChoiceProps<T>) {
  const labelId = useId();

  return (
    <section className='flex flex-col gap-2'>
      <h3 id={labelId} className='text-sm font-medium'>
        {label}
      </h3>
      <ToggleGroup
        aria-labelledby={labelId}
        variant='outline'
        className='grid w-full grid-cols-2'
        value={[value]}
        onValueChange={([next]) => {
          // Повторное нажатие на выбранный вариант присылает пустой список
          if (next) onChange(next as T);
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem key={option} value={option} className='h-10 justify-start aria-pressed:border-primary'>
            {renderOption(option)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </section>
  );
}

export function SettingsSheet() {
  const t = useDictionary();
  const [isOpen, setIsOpen] = useState(false);
  const { theme, mode, language, background, setTheme, setMode, setLanguage, setBackground } = usePreferences();

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger render={<Button variant='ghost' size='icon' className='size-10' aria-label={t.settings.title} />}>
        <SettingsIcon aria-hidden className='size-5' />
      </SheetTrigger>
      <SheetContent closeLabel={t.settings.close} className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{t.settings.title}</SheetTitle>
          <SheetDescription>{t.settings.description}</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-6 px-4 pb-6'>
          <Choice
            label={t.settings.theme}
            options={THEME_IDS}
            value={theme}
            onChange={setTheme}
            renderOption={(id) => (
              <>
                <span aria-hidden data-theme={id} className='size-4 shrink-0 rounded-full bg-primary' />
                {t.themes[id]}
              </>
            )}
          />
          <Choice
            label={t.settings.mode}
            options={MODES}
            value={mode}
            onChange={setMode}
            renderOption={(id) => t.modes[id]}
          />
          <Choice
            label={t.settings.background}
            options={['none', ...BACKGROUNDS]}
            value={background ?? 'none'}
            onChange={(id) => setBackground(id === 'none' ? null : id)}
            renderOption={(id) => t.backgrounds[id]}
          />
          <Choice
            label={t.settings.language}
            options={LANGUAGES}
            value={language}
            onChange={setLanguage}
            renderOption={(id) => <span lang={id}>{LANGUAGE_NAMES[id]}</span>}
          />
          <VaultSection onOpenDialog={() => setIsOpen(false)} />
          <AccountSection />
        </div>
      </SheetContent>
    </Sheet>
  );
}
