import { EmptyState } from "@wizeworks/silicaui-react";
import { staffWords, type Lang } from "@tendline/i18n";

/** Shown when no agency owns the address in the browser (TEN-02). */
export function UnknownHost({ host, local, lang }: { host: string; local: boolean; lang: Lang }) {
  const w = staffWords(lang).shared.unknownHost;
  return (
    <main className="grid grid-cols-1 min-h-dvh place-items-center bg-base-200 p-6">
      <EmptyState
        title={w.title}
        description={
          <>
            <span className="font-mono">{host}</span> {w.notLinked}
            {local && (
              <>
                {" "}{w.localAt}{" "}
                <span className="font-mono">app.&lt;slug&gt;.localhost:3000</span>{w.localSlug}{" "}
                <span className="font-mono">tenants/&lt;agency&gt;/tenant.json</span>.
              </>
            )}
          </>
        }
      />
    </main>
  );
}
