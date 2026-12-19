import type { Link, LinkGroup } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@launchtab/ui/components/dialog';
import { Label } from '@launchtab/ui/components/label';
import { NativeSelect, NativeSelectOption } from '@launchtab/ui/components/native-select';
import { useId, useState, type FormEvent } from 'react';
import { Field } from '@/components/Field';
import { useDebounced } from '@/components/useDebounced';
import { useDictionary } from '@/i18n/useDictionary';
import { createLink, updateLink } from './actions';
import { getDomain, parseAddress } from './address';
import { IconField } from './IconField';
import { isIconAddress, isLogoUrl, type IconChoice } from './icons';
import { CARD_CLASS, CardFace } from './LinkCard';

const MAX_TITLE = 100;
/** Пока адрес набирают, значок для недописанного домена не запрашивается. */
const PREVIEW_DELAY = 600;

function toChoice(iconUrl: string | null): IconChoice {
  if (!iconUrl) return { mode: 'auto', logoUrl: '', customUrl: '' };
  return isLogoUrl(iconUrl)
    ? { mode: 'logo', logoUrl: iconUrl, customUrl: '' }
    : { mode: 'custom', logoUrl: '', customUrl: iconUrl };
}

interface LinkDialogProps {
  /** Без ссылки форма создаёт новую. */
  link?: Link;
  groupId: string;
  groups: LinkGroup[];
  onClose: () => void;
}

export function LinkDialog({ link, groupId: initialGroupId, groups, onClose }: LinkDialogProps) {
  const dictionary = useDictionary();
  const t = dictionary.tabs;
  const groupFieldId = useId();
  const [isOpen, setIsOpen] = useState(true);
  const [address, setAddress] = useState(link?.url ?? '');
  const [title, setTitle] = useState(link?.title ?? '');
  const [groupId, setGroupId] = useState(initialGroupId);
  const [icon, setIcon] = useState(() => toChoice(link?.iconUrl ?? null));
  const [isChecked, setIsChecked] = useState(false);

  const url = parseAddress(address);
  const shownTitle = title.trim() || (url && (getDomain(url) ?? url)) || '';
  const iconUrl = { auto: '', logo: icon.logoUrl, custom: icon.customUrl.trim() }[icon.mode] || null;
  const isIconValid = !iconUrl || isIconAddress(iconUrl);
  const previewUrl = useDebounced(url ?? '', PREVIEW_DELAY);
  const previewIconUrl = useDebounced(isIconValid ? iconUrl : null, icon.mode === 'custom' ? PREVIEW_DELAY : 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!url || !isIconValid) {
      setIsChecked(true);
      return;
    }
    const values = { url, title: shownTitle.slice(0, MAX_TITLE), groupId, iconUrl };
    void (link ? updateLink(link, values) : createLink(values));
    setIsOpen(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} onOpenChangeComplete={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={dictionary.settings.close}
        className='max-h-dvh content-start overflow-y-auto max-sm:h-dvh max-sm:max-w-none max-sm:rounded-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-md'
      >
        <DialogHeader>
          <DialogTitle className='pr-8'>{link ? t.editLink : t.addLink}</DialogTitle>
        </DialogHeader>
        <form className='flex min-w-0 flex-col gap-4' noValidate onSubmit={submit}>
          <Field
            label={t.address}
            hint={t.addressHint}
            error={isChecked && !url ? t.addressError : null}
            value={address}
            inputMode='url'
            autoCapitalize='none'
            autoComplete='off'
            spellCheck={false}
            required
            onChange={(event) => setAddress(event.target.value)}
          />
          <Field
            label={t.title}
            hint={t.titleHint}
            value={title}
            maxLength={MAX_TITLE}
            autoComplete='off'
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className='flex flex-col gap-2'>
            <Label htmlFor={groupFieldId}>{t.group}</Label>
            <NativeSelect
              id={groupFieldId}
              className='w-full *:[select]:h-10'
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              {groups.map((group) => (
                <NativeSelectOption key={group.id} value={group.id}>
                  {group.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <IconField
            choice={icon}
            address={url ?? ''}
            error={isChecked && !isIconValid ? t.iconAddressError : null}
            onChange={setIcon}
          />
          <figure className='flex flex-col items-center gap-2'>
            <div className={`${CARD_CLASS} max-w-32`}>
              <CardFace link={{ title: shownTitle, url: previewUrl, iconUrl: previewIconUrl }} />
            </div>
            <figcaption className='text-sm text-muted-foreground'>{t.preview}</figcaption>
          </figure>
          <Button type='submit' className='h-10'>
            {link ? dictionary.common.save : t.addLink}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
