"use client";

import { useActionState } from "react";
import { Alert, Button, Card, CardActions, CardBody, CardTitle } from "@wizeworks/silicaui-react";
import Link from "next/link";
import type { RegionalCenterDetail } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { updateRegionalCenter } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";

/**
 * Deactivate or reactivate. A center is never deleted: past worksheets and invoices still name it.
 * It can't be deactivated while a client still has an open authorization with it.
 */
export function ActiveForm({ center }: { center: RegionalCenterDetail }) {
  const { t } = useWords();
  const w = t.settings.centers;
  const [state, action, pending] = useActionState(guardAction(updateRegionalCenter.bind(null, center.id)), initialFormState);
  const open = center.clientsWithOpenAuthorizations;
  const blocked = center.active && open > 0;
  return (
    <Card>
      <CardBody>
        <form action={action} className="contents">
          <input type="hidden" name="active" value={center.active ? "false" : "true"} />
          <CardTitle>{center.active ? w.deactivateTitle : w.inactiveTitle}</CardTitle>
          <p className="text-secondary">{w.inactiveText}</p>
          {blocked && (
            <p>
              {w.blocked(open)}{" "}
              <Link href={`/individuals?rc=${center.id}`} className="link link-primary">{w.seeClients}</Link>
            </p>
          )}
          {state.error && <Alert role="alert" color="error" variant="soft">{state.error}</Alert>}
          {!blocked && (
            <CardActions>
              <Button type="submit" loading={pending}>{center.active ? w.deactivate : w.reactivate}</Button>
            </CardActions>
          )}
        </form>
      </CardBody>
    </Card>
  );
}
