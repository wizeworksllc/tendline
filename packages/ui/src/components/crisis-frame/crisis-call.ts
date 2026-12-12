// Crisis mode (components.md, CrisisFrame): the parts of a running call that
// need no screen, kept apart so they can be tested on their own.

/** The running clock, as the consultant canvas draws it: "00:07", "04:12", "59:59", then "1:02:03". */
export function callClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** The same length for `<time datetime>`: "PT1H2M3S". */
export function callDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `PT${h ? `${h}H` : ""}${h || m ? `${m}M` : ""}${s % 60}S`;
}

/** What a click on a link looks like, read from the event and the link. */
export interface LinkClick {
  button: number;
  modified: boolean;
  defaultPrevented: boolean;
  href: string;
  target: string;
  download: boolean;
}

/**
 * Where a click would take this tab away from the running call, or null when
 * it would not: a new tab or window, a download, a jump within the page, or a
 * phone or email link (the crisis line is one) all leave the call in place.
 */
export function leaveTarget(click: LinkClick, here: URL): string | null {
  if (click.defaultPrevented || click.button !== 0 || click.modified || click.download) return null;
  if (click.target && click.target !== "_self") return null;
  const to = new URL(click.href, here);
  if (to.protocol !== "http:" && to.protocol !== "https:") return null;
  if (to.origin === here.origin && to.pathname === here.pathname && to.search === here.search) return null;
  return to.origin === here.origin ? `${to.pathname}${to.search}${to.hash}` : to.href;
}

/** The step to work on now: the first one not yet tried, or -1 when all were. */
export function currentStep(steps: readonly string[], tried: Readonly<Record<string, number | null>>): number {
  return steps.findIndex((s) => !(s in tried));
}
