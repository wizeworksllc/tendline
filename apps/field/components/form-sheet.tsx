"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@wizeworks/silicaui-react";
import { X } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { usePhone } from "@/lib/use-phone";

/**
 * A short form over the screen (components.md, Overlays): a sheet from the
 * bottom on a phone, where the thumb is; a dialog from 768 px. `typed`: closing
 * asks first, in the same place, and never opens a second one. `busy`: it waits
 * for the send. The caller keeps the fields, so turning the phone loses nothing.
 */
export function FormSheet({ open, onClose, title, typed, busy, save, children }: { open: boolean; onClose: () => void; title: string; typed: boolean; busy: boolean; save: ReactNode; children: ReactNode }) {
  const { t } = useWords();
  const w = t.checkout;
  const phone = usePhone();
  const [asking, setAsking] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  function close() {
    setAsking(false);
    onClose();
  }
  function leave() {
    if (busy) return;
    if (!typed) return close();
    setAsking(true);
    requestAnimationFrame(() => keep.current?.focus());
  }

  const Root = phone ? Drawer : Dialog;
  const Header = phone ? DrawerHeader : DialogHeader;
  const Title = phone ? DrawerTitle : DialogTitle;
  const Footer = phone ? DrawerFooter : DialogFooter;
  const inside = (
    <>
      {/* The bars pin inside the surface's padding (1.5rem), so they reach out over it: nothing shows past them. */}
      <Header sticky className="-top-6 flex-row items-center justify-between">
        <Title>{title}</Title>
        <Button variant="ghost" shape="square" aria-label={w.close} onClick={leave} disabled={busy} className="-my-2 -mr-2">
          <X aria-hidden />
        </Button>
      </Header>
      <div ref={fields} className="flex flex-col gap-5 py-4">
        {children}
      </div>
      {asking ? (
        <Footer sticky role="group" aria-label={w.discard.ask} className="-bottom-6 flex-col items-stretch gap-3">
          <p role="alert" className="font-medium">{w.discard.ask}</p>
          <div className="flex justify-end gap-2">
            <Button ref={keep} size="lg" className="px-3 text-base max-md:flex-auto" onClick={() => setAsking(false)}>{w.discard.keep}</Button>
            <Button color="error" size="lg" className="px-3 text-base max-md:flex-auto" onClick={close}>{w.discard.discard}</Button>
          </div>
        </Footer>
      ) : (
        <Footer sticky className="-bottom-6">
          {!phone && <Button size="lg" onClick={leave} disabled={busy}>{w.cancel}</Button>}
          {save}
        </Footer>
      )}
    </>
  );
  // The close button comes first on the page, but the keyboard starts on the first field.
  const first = () => fields.current?.querySelector<HTMLElement>("input:not([type=file]), textarea, button") ?? true;
  return (
    <Root open={open} disablePointerDismissal onOpenChange={(o: boolean) => !o && leave()}>
      {phone ? (
        <DrawerContent side="bottom" initialFocus={first} className="rounded-t-box">{inside}</DrawerContent>
      ) : (
        <DialogContent initialFocus={first} className="w-full max-w-[460px]">{inside}</DialogContent>
      )}
    </Root>
  );
}
