import { Toolbar as ToolbarPrimitive } from '@base-ui/react/toolbar';
import { cn } from 'cn';

/** Панель кнопок: Tab переходит в неё один раз, между кнопками ходят стрелками. */
function Toolbar({ className, ...props }: ToolbarPrimitive.Root.Props) {
  return (
    <ToolbarPrimitive.Root data-slot='toolbar' className={cn('flex items-center gap-0.5', className)} {...props} />
  );
}

function ToolbarButton({ className, ...props }: ToolbarPrimitive.Button.Props) {
  return (
    <ToolbarPrimitive.Button
      data-slot='toolbar-button'
      className={cn(
        'inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm font-medium whitespace-nowrap outline-none select-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground pointer-coarse:h-10 pointer-coarse:min-w-10 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
        className,
      )}
      {...props}
    />
  );
}

function ToolbarLink({ className, ...props }: ToolbarPrimitive.Link.Props) {
  return (
    <ToolbarPrimitive.Link
      data-slot='toolbar-link'
      className={cn(
        'inline-flex h-8 min-w-0 items-center rounded-lg px-2 text-sm font-medium text-tone-accent underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-10',
        className,
      )}
      {...props}
    />
  );
}

function ToolbarSeparator({ className, ...props }: ToolbarPrimitive.Separator.Props) {
  return (
    <ToolbarPrimitive.Separator
      data-slot='toolbar-separator'
      className={cn('mx-0.5 h-5 w-px shrink-0 bg-border', className)}
      {...props}
    />
  );
}

export { Toolbar, ToolbarButton, ToolbarLink, ToolbarSeparator };
