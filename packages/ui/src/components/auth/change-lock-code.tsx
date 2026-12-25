"use client";
// PLAT-01: change the app lock code from Me. The same 6 digits, the same
// hashing and the same wrong-try count as the lock itself (lock-code.ts): a
// wrong current code counts, and the last allowed wrong one signs the person
// out, as on the lock. The codes stay in this component and in localStorage.
import { useState, type FormEvent } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, PinInput, useToast } from "@wizeworks/silicaui-react";
import { LOCK_CODE_LENGTH, LOCKED_OUT } from "@tendline/contracts";
import { authWords, type Lang } from "@tendline/i18n";
import { leave, Problem } from "./app-lock";
import { changeLockCode } from "./lock-code";

/** A "Change lock code" button and the dialog it opens. */
export function ChangeLockCode({ lang, userId }: { lang: Lang; userId: string }) {
  const t = authWords(lang);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A new key empties the boxes after a refusal.
  const [round, setRound] = useState(0);
  const full = [current, first, again].every((c) => c.length === LOCK_CODE_LENGTH);

  const reset = () => {
    setCurrent("");
    setFirst("");
    setAgain("");
    setError(null);
    setRound((r) => r + 1);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!full || busy) return;
    setBusy(true);
    const result = await changeLockCode(userId, current, first, again);
    setBusy(false);
    if (result.ok) {
      setOpen(false);
      reset();
      toast.add({ title: t.lockChanged, type: "success" });
      return;
    }
    if (result.fault === "out") return void leave(userId, LOCKED_OUT);
    const fault = result.fault === "wrong" ? t.lockWrong(result.left) : result.fault === "tooEasy" ? t.lockTooEasy : t.lockMismatch;
    setCurrent(result.fault === "wrong" ? "" : current);
    setFirst("");
    setAgain("");
    setError(fault);
    setRound((r) => r + 1);
  };

  return (
    <Dialog
        disablePointerDismissal
        open={open}
      onOpenChange={(next: boolean) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger>
        <Button type="button" className="self-start max-sm:min-h-11">{t.lockChange}</Button>
      </DialogTrigger>
      <DialogContent className="w-full max-w-[460px]">
        <form className="flex flex-col gap-5" noValidate onSubmit={(e) => void save(e)}>
          <DialogHeader>
            <DialogTitle>{t.lockChange}</DialogTitle>
          </DialogHeader>
          <DialogDescription>{t.lockChangeLede}</DialogDescription>
          {error && <Problem text={error} />}
          <div className="flex flex-col gap-2">
            <span id="lock-change-current" className="text-sm font-medium">{t.lockCurrent}</span>
            <PinInput key={`c${round}`} length={LOCK_CODE_LENGTH} mask value={current} onValueChange={setCurrent} autoFocus disabled={busy} aria-labelledby="lock-change-current" className="justify-between" />
          </div>
          <div className="flex flex-col gap-2">
            <span id="lock-change-new" className="text-sm font-medium">{t.lockNewCode}</span>
            <PinInput key={`n${round}`} length={LOCK_CODE_LENGTH} mask value={first} onValueChange={setFirst} disabled={busy} aria-labelledby="lock-change-new" className="justify-between" />
          </div>
          <div className="flex flex-col gap-2">
            <span id="lock-change-again" className="text-sm font-medium">{t.lockAgain}</span>
            <PinInput key={`a${round}`} length={LOCK_CODE_LENGTH} mask value={again} onValueChange={setAgain} disabled={busy} aria-labelledby="lock-change-again" className="justify-between" />
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setOpen(false)} disabled={busy}>{t.lockKeep}</Button>
            <Button type="submit" color="primary" loading={busy} disabled={!full}>{t.lockSave}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
