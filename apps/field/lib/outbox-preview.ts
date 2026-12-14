// PLAT-08: a look at the Waiting to send page with items in it, for the page
// review on dev. A real outbox fills only when the phone loses signal, and a
// reviewer's browser tools stop with the signal. Dev only (TENDLINE_ENV=dev):
// staging and production always show the device's own outbox. The sample items
// live only in memory: nothing is written to the device and nothing is sent.
import type { OutboxEntry } from "./outbox";

/** Whether `/outbox?preview=1` shows the sample items: only on dev, and only when asked. */
export function outboxPreviewAllowed(env: Record<string, string | undefined>, preview: string | undefined): boolean {
  return env.TENDLINE_ENV === "dev" && preview === "1";
}

const minutesAgo = (now: number, m: number) => new Date(now - m * 60_000).toISOString();

/** Made-up items: two waiting to send and one the office did not accept. Clients by made-up initials only. */
export function previewEntries(now: number = Date.now()): OutboxEntry[] {
  return [
    {
      id: "preview-refused",
      seq: 1,
      item: { id: "preview-refused", kind: "check_in", visitId: "preview-visit-1", at: minutesAgo(now, 8 * 24 * 60), body: { method: "qr" } },
      label: { client: "Zion F." },
      refused: "It is more than 7 days old. Tell the office what happened",
      refusedCode: "TOO_OLD",
    },
    {
      id: "preview-check-out",
      seq: 2,
      item: { id: "preview-check-out", kind: "check_out", visitId: "preview-visit-2", at: minutesAgo(now, 42), body: {} },
      label: { client: "Deja A." },
      refused: null,
    },
    {
      id: "preview-note",
      seq: 3,
      item: { id: "preview-note", kind: "note", visitId: "preview-visit-2", at: minutesAgo(now, 38), body: { answers: {} } },
      label: { client: "Deja A." },
      refused: null,
    },
  ];
}
