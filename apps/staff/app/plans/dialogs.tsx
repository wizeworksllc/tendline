"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Fieldset, FieldsetLegend, Input, Label, NativeSelect, Radio } from "@wizeworks/silicaui-react";
import { SIGNER_ROLES, STAFF_SIGNER_ROLES, type ClientContact, type PlanDetail, type PlanTemplate, type SearchIndex, type SignerRole } from "@tendline/contracts";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@tendline/ui/icons";
import { ConsequenceList, type ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { FormDialog, TextField } from "@/components/form-dialog";
import { formatShortDay } from "@/lib/format";
import { words } from "@/lib/words";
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
      trigger={clientId ? <Button>Start a plan</Button> : <Button color="primary">New plan</Button>}
      title="Start a plan"
      description="The plan starts as a draft from this agency's template. Nobody sees it outside the team until it is sent for signature."
      action={createPlan}
      submitLabel="Start plan"
    >
      {() => (
        <>
          {clientId ? (
            <input type="hidden" name="clientId" value={clientId} />
          ) : (
          <div className="flex flex-col gap-1.5">
            <Label id={labelId}>Client</Label>
            <Combobox
              items={items}
              value={items.find((i) => i.value === client) ?? null}
              onValueChange={(next) => setClient((next as { value: string } | null)?.value ?? "")}
              placeholder="Last name or UCI"
              emptyMessage="No active client matches"
              aria-labelledby={labelId}
              required
            />
            <input type="hidden" name="clientId" value={client} />
          </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={typeId}>Plan</Label>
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
  return (
    <FormDialog
      trigger={<Button color="primary">Send for signature</Button>}
      title="Send for signature"
      description="The words lock while signatures are collected. To change them, take the plan back to draft; signatures already recorded come off."
      action={sendPlan.bind(null, plan.id)}
      submitLabel="Send for signature"
    >
      {() =>
        plan.signers.length ? (
          <ol className="flex list-inside list-decimal flex-col gap-1">
            {plan.signers.map((s) => (
              <li key={s.id}>
                {s.name} <span className="text-secondary">· {words.signerRole[s.role]}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-secondary">Nobody is listed to sign yet. Add them under Who signs first.</p>
        )
      }
    </FormDialog>
  );
}

/** Waiting for signatures back to draft. */
export function TakeBackDialog({ plan }: { plan: PlanDetail }) {
  const signed = plan.signatures.signed;
  return (
    <FormDialog
      trigger={<Button>Take back to draft</Button>}
      title="Take back to draft"
      description={
        signed
          ? `${signed === 1 ? "The signature" : `The ${signed} signatures`} already recorded come off. Everyone signs again after the change.`
          : "No signature is recorded yet. The plan can be changed and sent again."
      }
      action={takeBackPlan.bind(null, plan.id)}
      submitLabel="Take back to draft"
      submitColor={signed ? "error" : "primary"}
    >
      {() => null}
    </FormDialog>
  );
}

/** A final plan's review: a new draft version copied from it. */
/** due: the review date is near or past, so this is the next step and the button is primary. */
export function ReviseDialog({ plan, due }: { plan: PlanDetail; due: boolean }) {
  return (
    <FormDialog
      trigger={due ? <Button color="primary">Start review</Button> : <Button>Start review</Button>}
      title="Start a review"
      description={`Copies v${plan.version} into a new draft, v${plan.version + 1}. v${plan.version} stays final and in use until v${plan.version + 1} is signed.`}
      action={revisePlan.bind(null, plan.id)}
      submitLabel="Start review"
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
      trigger={<Button size="sm">Edit</Button>}
      title="Who signs"
      description="In signing order. Staff sign in the app. A contact who uses the family portal signs there. Anyone else signs on paper, and you record the date."
      action={saveSigners.bind(null, plan.id)}
      submitLabel="Save signers"
      size="lg"
    >
      {() => (
        <div className="flex flex-col gap-3">
          {rows.map((r, i) => {
            const isStaff = STAFF_SIGNER_ROLES.includes(r.role);
            const person = active.find((s) => s.id === r.staffId);
            return (
              <Fieldset key={r.key} className="grid gap-2 border-t border-base-300 pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-start">
                <FieldsetLegend className="sr-only">Signer {i + 1}</FieldsetLegend>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`role-${r.key}`}>Role</Label>
                  <NativeSelect id={`role-${r.key}`} name="role" value={r.role} onChange={(e) => set(r.key, { role: e.target.value as SignerRole, staffId: "", contactId: "", name: "" })}>
                    {SIGNER_ROLES.map((role) => (
                      <option key={role} value={role}>{words.signerRole[role]}</option>
                    ))}
                  </NativeSelect>
                </div>
                {isStaff ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`staff-${r.key}`}>Staff member</Label>
                    <NativeSelect id={`staff-${r.key}`} value={r.staffId} onChange={(e) => set(r.key, { staffId: e.target.value })} required>
                      <option value="">Choose who signs</option>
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
                        <Label htmlFor={`contact-${r.key}`}>Who</Label>
                        <NativeSelect
                          id={`contact-${r.key}`}
                          value={r.contactId}
                          onChange={(e) => {
                            const k = contacts.find((x) => x.id === e.target.value);
                            set(r.key, { contactId: e.target.value, name: k?.name ?? "" });
                          }}
                        >
                          <option value="">Someone not in the contacts</option>
                          {contacts.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.name} · {words.contactRelationship[k.relationship]}
                              {k.portalInvitedOn ? " · signs in the portal" : ""}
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
                    <Label htmlFor={`name-${r.key}`}>Name</Label>
                    <Input
                      id={`name-${r.key}`}
                      name="name"
                      value={r.name}
                      onChange={(e) => set(r.key, { name: e.target.value })}
                      placeholder={r.role === "facility" ? "Day program or home" : "Full name"}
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
                  <Button type="button" size="sm" variant="ghost" aria-label={`Move signer ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Move signer ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Remove signer ${i + 1}`} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>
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
              Add signer
            </Button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}

/** Record one signature: in the app for staff, or on paper with its date. */
export function SignDialog({ plan, signer, today }: { plan: PlanDetail; signer: PlanDetail["signers"][number]; today: string }) {
  const sentOn = plan.sentOn ?? today;
  // The last signature makes the plan final. Say so, and what it replaces, before it is recorded.
  const last = plan.signers.filter((s) => !s.signedOn).length === 1;
  const inUse = plan.versions.find((v) => v.status === "final" && v.id !== plan.id);
  const effects: ConsequenceLine[] = [
    { tone: "main", result: `v${plan.version} becomes final`, detail: "It is the plan in use from now on. Nobody can change its words." },
    ...(inUse
      ? [{ tone: "main" as const, result: `v${inUse.version} is replaced`, detail: "It stays in the version history, marked as replaced." }]
      : []),
    { tone: "none", result: "Nothing else changes", detail: "The other signatures stay as recorded." },
  ];
  return (
    <FormDialog
      trigger={<Button size="sm">Record signature</Button>}
      title="Record a signature"
      description={`${signer.name}, ${words.signerRole[signer.role]}. ${signer.staffId ? "Staff sign here in the app, or on the printed plan." : "Use the date on the signed paper copy. Keep the paper with the client's file."}`}
      action={recordSignature.bind(null, plan.id, signer.id)}
      submitLabel={last ? "Record and make final" : "Record signature"}
      size="sm"
    >
      {(v) => (
        <>
          {signer.staffId ? (
            <Fieldset>
              <FieldsetLegend>How it was signed</FieldsetLegend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Radio name="method" value="in_app" color="primary" defaultChecked={(v?.method ?? "in_app") === "in_app"}>{words.signMethod.in_app}</Radio>
                <Radio name="method" value="paper" color="primary" defaultChecked={v?.method === "paper"}>{words.signMethod.paper}</Radio>
              </div>
            </Fieldset>
          ) : (
            <input type="hidden" name="method" value="paper" />
          )}
          <TextField
            label="Date signed"
            name="signedOn"
            type="date"
            defaultValue={v?.signedOn ?? today}
            hint={sentOn === today ? "The plan was sent today." : `Between ${formatShortDay(sentOn)}, when it was sent, and today.`}
            required
          />
          {last && (
            <div className="flex flex-col gap-3 border-t border-base-300 pt-4">
              <p className="text-sm font-semibold">This is the last signature</p>
              <ConsequenceList lines={effects} />
            </div>
          )}
        </>
      )}
    </FormDialog>
  );
}
