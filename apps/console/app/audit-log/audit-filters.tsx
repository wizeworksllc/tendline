"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { NativeSelect } from "@wizeworks/silicaui-react";
import { OPERATOR_EVENT_ACTIONS, type OperatorEventPage } from "@tendline/contracts";
import { consoleWords } from "@tendline/i18n";

const t = consoleWords;

/**
 * TEN-06 (C10): narrows the log by agency, kind of change and operator. The choices are
 * in the address (?tenant=&action=&operator=), so a view can be shared; the API applies
 * them together, and a change starts again on page 1.
 */
export function AuditFilters({ log }: { log: Pick<OperatorEventPage, "tenantId" | "action" | "operatorId" | "tenants" | "operators"> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const ids = { tenant: useId(), action: useId(), operator: useId() };
  const set = (key: "tenant" | "action" | "operator", value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(next.size ? `${pathname}?${next}` : pathname);
  };
  const width = "w-full sm:w-56";
  return (
    <>
      <div className={width}>
        <label htmlFor={ids.tenant} className="sr-only">{t.auditFilters.tenant}</label>
        <NativeSelect id={ids.tenant} value={log.tenantId ?? ""} onChange={(e) => set("tenant", e.target.value)} className="w-full">
          <option value="">{t.auditFilters.allTenants}</option>
          {log.tenants.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </NativeSelect>
      </div>
      <div className={width}>
        <label htmlFor={ids.action} className="sr-only">{t.auditFilters.action}</label>
        <NativeSelect id={ids.action} value={log.action ?? ""} onChange={(e) => set("action", e.target.value)} className="w-full">
          <option value="">{t.auditFilters.allActions}</option>
          {OPERATOR_EVENT_ACTIONS.map((a) => <option key={a} value={a}>{t.operatorEvent[a]}</option>)}
        </NativeSelect>
      </div>
      <div className={width}>
        <label htmlFor={ids.operator} className="sr-only">{t.auditFilters.operator}</label>
        <NativeSelect id={ids.operator} value={log.operatorId ?? ""} onChange={(e) => set("operator", e.target.value)} className="w-full">
          <option value="">{t.auditFilters.allOperators}</option>
          {log.operators.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </NativeSelect>
      </div>
    </>
  );
}
