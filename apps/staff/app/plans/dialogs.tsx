"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Fieldset, FieldsetLegend, Input, Label, NativeSelect, Radio } from "@wizeworks/silicaui-react";
import { SIGNER_ROLES, STAFF_SIGNER_ROLES, type ClientContact, type PlanDetail, type PlanTemplate, type SearchIndex, type SignerRole } from "@tendline/contracts";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@tendline/ui/icons";
import { ConsequenceList, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { FormDialog, DateTextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { createPlan, recordSignature, revisePlan, saveSigners, sendPlan, takeBackPlan } from "./actions";

/** CLIENT-02: start a plan for a client from one of the agency's templates. */
export function NewPlanDialog({
  templates,
  clients,
  clientId,
}: {
  templates: PlanTemplate[];
  clients: SearchIndex["clients"];
  /** Chosen already, as on a client's record: only the plan is asked for. */
  clientId?: string;
}) {
  const { t } = useWords();
  const w = t.clients.plans;
  const labelId = useId();
  const typeId = useId();
  const items = useMemo(
    () => clients.filter((c) => c.status !== "discharged").map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}` })),
    [clients],
  );
  const [client, setClient] = useState(clientId ?? "");
  return (
    <FormDialog
      // On a client's record the header holds the main action, so this one is plain.
      trigger={clientId ? <Button>{w.startAPlan}</Button> : <Button color="primary">{w.newPlan}</Button>}
      title={w.startAPlan}
      description={w.startText}
      action={createPlan}
      submitLabel={w.startSubmit}
    >
      {() => (
        <>
          {clientId ? (
            <input type="hidden" name="clientId" value={clientId} />
          ) : (
          <div className="flex flex-col gap-1.5">
            <Label id={labelId}>{w.client}</Label>
            <Combobox
              items={items}
              value={items.find((i) => i.value === client) ?? null}
              onValueChange={(next) => setClient((next as { value: string } | null)?.value ?? "")}
              placeholder={w.clientPlaceholder}
              emptyMessage={w.noClient}
              aria-labelledby={labelId}
              required
            />
            <input type="hidden" name="clientId" value={client} />
          </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={typeId}>{w.plan}</Label>
            <NativeSelect id={typeId} name="type" defaultValue={templates[0]?.type ?? ""} required>
              {templates.map((t) => (
                <option key={t.type} value={t.type}>{t.name}</option>
              ))}
            </NativeSelect>
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** Draft to waiting for signatures. */
export function SendDialog({ plan }: { plan: PlanDetail }) {
  const { t, terms } = useWords();
  const w = t.clients.plans;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.send}</Button>}
      title={w.send}
      description={w.sendText}
      action={sendPlan.bind(null, plan.id)}
      submitLabel={w.send}
    >
      {() =>
        plan.signers.length ? (
          <>
            <ol className="flex list-inside list-decimal flex-col gap-1">
              {plan.signers.map((s) => (
                <li key={s.id}>
                  {s.name} <span className="text-secondary">· {terms.signerRole[s.role]}</span>
                </li>
              ))}
            </ol>
            {/* PORTAL-03: optional; the people who sign in the portal see it. */}
            <DateTextField mode="pick" label={w.signByLabel} name="signBy" hint={w.signByHint} />
          </>
        ) : (
          <p className="text-secondary">{w.noSigners}</p>
        )
      }
    </FormDialog>
  );
}

/** Waiting for signatures back to draft. */
export function TakeBackDialog({ plan }: { plan: PlanDetail }) {
  const { t } = useWords();
  const w = t.clients.plans;
  const signed = plan.signatures.signed;
  return (
    <FormDialog
      trigger={<Button>{w.takeBack}</Button>}
      title={w.takeBack}
      description={signed ? w.takeBackSigned(signed) : w.takeBackNone}
      action={takeBackPlan.bind(null, plan.id)}
      submitLabel={w.takeBack}
      submitColor={signed ? "error" : "primary"}
    >
      {() => null}
    </FormDialog>
  );
}

/** A final plan's review: a new draft version copied from it. */
/** due: the review date is near or past, so this is the next step and the button is primary. */
export function ReviseDialog({ plan, due }: { plan: Pick<PlanDetail, "id" | "version">; due: boolean }) {
  const { t } = useWords();
  const w = t.clients.plans;
  return (
    <FormDialog
      trigger={due ? <Button color="primary">{w.startReview}</Button> : <Button>{w.startReview}</Button>}
      title={w.startReviewTitle}
      description={w.reviewText(plan.version)}
      action={revisePlan.bind(null, plan.id)}
      submitLabel={w.startReview}
    >
      {() => null}
    </FormDialog>
  );
}

interface SignerRow {
  key: number;
  role: SignerRole;
  name: string;
  staffId: string;
  /** One of the client's contacts, or "" for a name typed in. */
  contactId: string;
}

/**
 * Who signs, in order. A BCBA or consultant is chosen from staff; anyone else is
 * one of the client's contacts (who signs in the portal when they use it) or a
 * name typed in. bcbaIds: staff who hold the BCBA role.
 */
export function SignersDialog({ plan, staff, bcbaIds, contacts }: { plan: PlanDetail; staff: SearchIndex["staff"]; bcbaIds: string[]; contacts: ClientContact[] }) {
  const { t, terms } = useWords();
  const w = t.clients.plans;
  const active = staff.filter((s) => s.active);
  const start = (): SignerRow[] => {
    const rows: SignerRow[] = plan.signers.map((s, i) => ({ key: i, role: s.role, name: s.name, staffId: s.staffId ?? "", contactId: s.contactId ?? "" }));
    // Roles the template expects but nobody fills yet, ready to name.
    for (const role of plan.suggestedSigners) {
      if (!rows.some((r) => r.role === role)) rows.push({ key: rows.length, role, name: "", staffId: "", contactId: "" });
    }
    return rows;
  };
  const [rows, setRows] = useState<SignerRow[]>(start);
  const [next, setNext] = useState(100);
  const set = (key: number, change: Partial<SignerRow>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const move = (i: number, by: number) =>
    setRows((all) => {
      const out = [...all];
      const [row] = out.splice(i, 1);
      out.splice(i + by, 0, row!);
      return out;
    });
  return (
    <FormDialog
      trigger={<Button size="sm" aria-label={t.common.editNamed(w.whoSigns)}>{t.common.edit}</Button>}
      title={w.signersTitle}
      description={w.signersText}
      action={saveSigners.bind(null, plan.id)}
      submitLabel={w.saveSigners}
      size="lg"
    >
      {() => (
        <div className="flex flex-col gap-3">
          {rows.map((r, i) => {
            const isStaff = STAFF_SIGNER_ROLES.includes(r.role);
            const person = active.find((s) => s.id === r.staffId);
            return (
              <Fieldset key={r.key} className="grid grid-cols-1 gap-2 border-t border-base-300 pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-start">
                <FieldsetLegend className="sr-only">{w.signer(i + 1)}</FieldsetLegend>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`role-${r.key}`}>{w.role}</Label>
                  <NativeSelect id={`role-${r.key}`} name="role" value={r.role} onChange={(e) => set(r.key, { role: e.target.value as SignerRole, staffId: "", contactId: "", name: "" })}>
                    {SIGNER_ROLES.map((role) => (
                      <option key={role} value={role}>{terms.signerRole[role]}</option>
                    ))}
                  </NativeSelect>
                </div>
                {isStaff ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`staff-${r.key}`}>{w.staffMember}</Label>
                    <NativeSelect id={`staff-${r.key}`} value={r.staffId} onChange={(e) => set(r.key, { staffId: e.target.value })} required>
                      <option value="">{w.chooseSigner}</option>
                      {active.filter((s) => r.role !== "bcba" || bcbaIds.includes(s.id) || s.id === r.staffId).map((s) => (
                        <option key={s.id} value={s.id}>{s.name} · {s.title}</option>
                      ))}
                    </NativeSelect>
                    <input type="hidden" name="staffId" value={r.staffId} />
                    <input type="hidden" name="contactId" value="" />
                    <input type="hidden" name="name" value={person?.name ?? ""} />
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {contacts.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`contact-${r.key}`}>{w.who}</Label>
                        <NativeSelect
                          id={`contact-${r.key}`}
                          value={r.contactId}
                          onChange={(e) => {
                            const k = contacts.find((x) => x.id === e.target.value);
                            set(r.key, { contactId: e.target.value, name: k?.name ?? "" });
                          }}
                        >
                          <option value="">{w.notInContacts}</option>
                          {contacts.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.name} · {terms.contactRelationship[k.relationship]}
                              {k.portalInvitedOn ? w.signsInPortal : ""}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    )}
                    <input type="hidden" name="contactId" value={r.contactId} />
                    {r.contactId ? (
                      <input type="hidden" name="name" value={r.name} />
                    ) : (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`name-${r.key}`}>{t.clients.field.name}</Label>
                    <Input
                      id={`name-${r.key}`}
                      name="name"
                      value={r.name}
                      onChange={(e) => set(r.key, { name: e.target.value })}
                      placeholder={r.role === "facility" ? w.facilityPlaceholder : w.namePlaceholder}
                      maxLength={120}
                      required
                      autoComplete="off"
                    />
                  </div>
                    )}
                    <input type="hidden" name="staffId" value="" />
                  </div>
                )}
                <div className="flex gap-1 sm:pt-7">
                  <Button type="button" size="sm" variant="ghost" aria-label={w.moveUp(i + 1)} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={w.moveDown(i + 1)} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={w.removeSigner(i + 1)} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </Fieldset>
            );
          })}
          <div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setRows((all) => [...all, { key: next, role: "guardian", name: "", staffId: "", contactId: "" }]);
                setNext((n) => n + 1);
              }}
              disabled={rows.length >= 8}
            >
              <Plus aria-hidden />
              {w.addSigner}
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}

/** Record one signature: in the app for staff, or on paper with its date. */
/** ownOnly: the reader signs their own line without the right to record others', so only in the app. */
export function SignDialog({ plan, signer, today, ownOnly = false }: { plan: PlanDetail; signer: PlanDetail["signers"][number]; today: string; ownOnly?: boolean }) {
  const { t, terms, f } = useWords();
  const w = t.clients.plans;
  const sentOn = plan.sentOn ?? today;
  // The last signature makes the plan final. Say so, and what it replaces, before it is recorded.
  const last = plan.signers.filter((s) => !s.signedOn).length === 1;
  const inUse = plan.versions.find((v) => v.status === "final" && v.id !== plan.id);
  const effects: ConsequenceLine[] = [
    { tone: "main", result: w.becomesFinal(plan.version), detail: w.becomesFinalDetail },
    ...(inUse ? [{ tone: "main" as const, result: w.isReplaced(inUse.version), detail: w.isReplacedDetail }] : []),
    { tone: "none", result: w.nothingElse, detail: w.nothingElseDetail },
  ];
  return (
    <FormDialog
      trigger={<Button size="sm">{w.recordSignature}</Button>}
      title={w.recordTitle}
      description={w.recordText(signer.name, terms.signerRole[signer.role], Boolean(signer.staffId))}
      action={recordSignature.bind(null, plan.id, signer.id)}
      submitLabel={last ? w.recordFinal : w.recordSignature}
      size="sm"
    >
      {(v) => (
        <>
          {ownOnly ? (
            <input type="hidden" name="method" value="in_app" />
          ) : signer.staffId ? (
            <Fieldset>
              <FieldsetLegend>{w.howSigned}</FieldsetLegend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Radio name="method" value="in_app" color="primary" defaultChecked={(v?.method ?? "in_app") === "in_app"}>{terms.signMethod.in_app}</Radio>
                <Radio name="method" value="paper" color="primary" defaultChecked={v?.method === "paper"}>{terms.signMethod.paper}</Radio>
              </div>
            </Fieldset>
          ) : (
            <input type="hidden" name="method" value="paper" />
          )}
          <DateTextField mode="type"
            label={w.dateSigned}
            name="signedOn"
            defaultValue={v?.signedOn ?? today}
            hint={sentOn === today ? w.sentToday : w.sentBetween(f.dateShort(sentOn))}
            required
          />
          {last && (
            <div className="flex flex-col gap-3 border-t border-base-300 pt-4">
              <p className="text-sm font-semibold">{w.lastSignature}</p>
              <ConsequenceList lines={effects} />
            </div>
          )}
        </>
      )}
    </FormDialog>
  );
}
