"use client";

import { useActionState } from "react";
import { Alert, Button, Card, CardActions, CardBody, CardTitle } from "@wizeworks/silicaui-react";
import Link from "next/link";
import type { RegionalCenterDetail } from "@tendline/contracts";
import { initialFormState } from "@/lib/form-state";
import { updateRegionalCenter } from "./actions";

/**
 * Deactivate or reactivate. A center is never deleted: past worksheets and invoices still name it.
 * It can't be deactivated while a client still has an open authorization with it.
 */
export function ActiveForm({ center }: { center: RegionalCenterDetail }) {
  const [state, action, pending] = useActionState(updateRegionalCenter.bind(null, center.id), initialFormState);
  const open = center.clientsWithOpenAuthorizations;
  const blocked = center.active && open > 0;
  return (
    <Card>
      <CardBody>
        <form action={action} className="contents">
          <input type="hidden" name="active" value={center.active ? "false" : "true"} />
          <CardTitle>{center.active ? "Deactivate this Regional Center" : "This Regional Center is inactive"}</CardTitle>
          <p className="text-secondary">
            It stays on past worksheets and invoices. New services and authorizations can&apos;t use it.
          </p>
          {blocked && (
            <p>
              Available once no client has an open authorization here. {open} {open === 1 ? "client has one" : "clients have one"} today, active or on hold.{" "}
              <Link href={`/clients?rc=${center.id}`} className="link link-primary">See clients</Link>
            </p>
          )}
          {state.error && <Alert role="alert" color="error" variant="soft">{state.error}</Alert>}
          {!blocked && (
            <CardActions>
              <Button type="submit" loading={pending}>{center.active ? "Deactivate" : "Reactivate"}</Button>
            </CardActions>
          )}
        </form>
      </CardBody>
    </Card>
  );
}
