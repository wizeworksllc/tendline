import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { PLAN_TYPES, type PlanSummary } from "@tendline/contracts";
import { FileText } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { planTemplates } from "@/app/plans/data";
import { NewPlanDialog } from "@/app/plans/dialogs";

import { planState, planWhen, signatureCount } from "@/lib/plans";
import { getClient, getClientPlans } from "../../data";
import { rights } from "@/lib/rights";
import { readerToday } from "@/lib/zone";
import { getWords } from "@/lib/lang";

export const metadata: Metadata = { title: "Client plans" };

/** In use while a newer version is being written or signed: say which one consultants and families see. */
function inUseNote(items: PlanSummary[]): { title: string; text: string } | null {
  for (const type of PLAN_TYPES) {
    const mine = items.filter((p) => p.type === type);
    const final = mine.find((p) => p.status === "final");
    const next = mine.find((p) => p.status === "draft" || p.status === "signing");
    if (final && next) {
      return {
        title: `Version ${final.version} stays in use`,
        text: `Consultants and families see version ${final.version} of the ${final.title} until version ${next.version} is signed by everyone listed. Then version ${next.version} replaces it everywhere, including the card steps.`,
      };
    }
  }
  return null;
}

/** CLIENT-02, CLIENT-04: every version of the client's plans, with which one is in use. */
export default async function ClientPlansPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, list, templates, can] = await Promise.all([getClient(id), getClientPlans(id), planTemplates(), rights()]);
  if (!client || !list) notFound();
  const now = await readerToday();
  const { lang } = await getWords();
  // A plan type the client has no version of yet can be started here.
  const startable = templates.filter((t) => !list.items.some((p) => p.type === t.type));
  const note = inUseNote(list.items);
  const name = { id: client.id, firstName: client.firstName, lastName: client.lastName, preferredName: client.preferredName, uci: client.uci, status: client.status };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-secondary">A signed plan is locked. A change starts a new version, and the signed one stays in use until the new one is signed.</p>
        {startable.length > 0 && client.status !== "discharged" && can.plans && <NewPlanDialog templates={startable} clients={[name]} clientId={client.id} />}
      </div>

      {note && (
        <Alert color="info" variant="soft">
          <AlertContent>
            <AlertTitle>{note.title}</AlertTitle>
            <AlertDescription>{note.text}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {list.items.length ? (
        <div className="@container">
          <Card>
            <Table hover stack="xl">
              <thead>
                <tr>
                  <th scope="col">Plan</th>
                  <th scope="col">Status</th>
                  <th scope="col">Signatures</th>
                  <th scope="col">Last change</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((p) => {
                  const state = planState(p, now, lang);
                  return (
                  <tr key={p.id}>
                    <th scope="row">
                      <Link href={`/plans/${p.id}`} className="link link-hover">{p.title}</Link>
                      <div className="font-normal text-secondary">Version {p.version}</div>
                    </th>
                    <td>
                      {/* The final version is the one consultants and families see. */}
                      <StateLabel tone={state.tone} text={state.text === "Final" ? "In use" : state.text} />
                    </td>
                    <td data-label="Signatures" className="tabular-nums">{signatureCount(p, lang)}</td>
                    <td data-label="Last change">{planWhen(p, now, lang)}</td>
                  </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </div>
      ) : (
        <Card>
          <CardBody>
            <EmptyState icon={<FileText aria-hidden />} title="No plans yet" description="Start the client's first plan from one of the agency's templates." />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
