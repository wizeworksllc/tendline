import { EmptyState } from "@wizeworks/silicaui-react";
import { pausedAgencyWords, type Lang } from "@tendline/i18n";

/** TEN-06: every app at a suspended agency's address shows this instead of "no agency uses this address". */
export function PausedAgency({ agency, lang }: { agency: string; lang: Lang }) {
  const w = pausedAgencyWords(lang);
  return (
    <main className="grid min-h-dvh grid-cols-1 place-items-center bg-base-200 p-6">
      <EmptyState
        title={w.title(agency)}
        description={
          <>
            {w.text(agency)}
            <span className="mt-2 block font-semibold">{w.crisis}</span>
          </>
        }
      />
    </main>
  );
}
