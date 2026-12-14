'use client';
/**
 * Sheets (dialogs) and the basket drawer, on Radix Dialog: focus is trapped, Escape closes,
 * and focus returns to the control that opened it.
 */
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icon';
import { lastFocusedOutsideDialogs } from '@/lib/focus-return';

/**
 * Remember what had focus when a sheet opened and put focus back there when it closes. Many sheets
 * open from state (overlays, ?item= links) rather than a Radix Trigger, and the opener may have
 * re-rendered in between, so an opener can tag itself with `data-focus-key` to be found again.
 * The last focused element outside any dialog is tracked globally, because by the time a sheet's
 * effects run Radix has already moved focus inside it.
 */
function useReturnFocus(open: boolean) {
  const opener = useRef<{ el: HTMLElement | null; key: string | null }>({ el: null, key: null });
  useEffect(() => {
    if (!open) return;
    const el = lastFocusedOutsideDialogs();
    opener.current = { el, key: el?.closest<HTMLElement>('[data-focus-key]')?.dataset.focusKey ?? null };
  }, [open]);
  return (e: Event) => {
    const { el, key } = opener.current;
    const target = el?.isConnected ? el : key ? document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(key)}"]`) : null;
    if (!target) return;
    e.preventDefault();
    target.focus();
  };
}

export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  footer,
  wide,
  icon,
  description,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  icon?: ReactNode;
  description?: string;
}) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content
          className={`sheet ${wide ? 'wide' : ''}`}
          onCloseAutoFocus={onCloseAutoFocus}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="sh">
            {icon}
            <Dialog.Title asChild>
              <h2>{title}</h2>
            </Dialog.Title>
            <span className="sp" />
            <Dialog.Close className="btn g0 ico" aria-label="Close">
              <Icon name="x" />
            </Dialog.Close>
          </div>
          {description ? <Dialog.Description className="sr-only">{description}</Dialog.Description> : null}
          <div className="sb">{children}</div>
          {footer ? <div className="sf">{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const onCloseAutoFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content className="drawer" aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
          <div className="sh">
            <Icon name="cart" />
            <Dialog.Title asChild>
              <h2>{title}</h2>
            </Dialog.Title>
            <span className="sp" />
            <Dialog.Close className="btn g0 ico" aria-label="Close basket">
              <Icon name="x" />
            </Dialog.Close>
          </div>
          <div className="dbody">{children}</div>
          <div className="sf">{footer}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
