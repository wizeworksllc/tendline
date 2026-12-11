import { EmptyState } from "@wizeworks/silicaui-react";

/** Shown when no agency owns the address in the browser (TEN-02). */
export function UnknownHost({ host, local }: { host: string; local: boolean }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-base-200 p-6">
      <EmptyState
        title="No agency uses this address"
        description={
          <>
            <span className="font-mono">{host}</span> is not linked to an agency. Check the address, or ask your
            agency for the right one.
            {local && (
              <>
                {" "}On this computer, each agency is at{" "}
                <span className="font-mono">app.&lt;slug&gt;.localhost:3000</span>, where the slug is in its{" "}
                <span className="font-mono">tenants/&lt;agency&gt;/tenant.json</span>.
              </>
            )}
          </>
        }
      />
    </main>
  );
}
