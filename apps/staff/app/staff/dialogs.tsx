"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { Alert, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { CredentialType, StaffDetail, StaffMember } from "@tendline/contracts";
import { ChevronDown } from "@tendline/ui/icons";
import { CheckboxesField, ChoiceField, FormDialog, MultiSelectField, TextField, picked } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { words } from "@/lib/words";
import { today } from "@/lib/format";
import { monthLabel, monthTabs } from "@/lib/billing";
import { addCredential, createStaff, setHourTarget, updateStaff } from "./actions";


/** Who can supervise: active BCBAs, Operations and Owners, never the person themself. */
const supervisorOptions = (people: StaffMember[], self?: string) => ({
    "": "No supervisor",
    ...Object.fromEntries(
        people
            .filter((p) => p.id !== self && p.roles.some((r) => r === "bcba" || r === "operations" || r === "owner"))
            .map((p) => [p.id, `${p.name}, ${p.title}`]),
    ),
});

/** STAFF-01: the list's one primary action. */
export function AddStaffDialog({ people }: { people: StaffMember[] }) {
    return (
        <FormDialog
            trigger={<Button color="primary">Add staff</Button>}
            title="Add a staff member"
            description="Credentials are added on their page after this."
            action={createStaff}
            submitLabel="Add staff"
            size="lg"
        >
            {(v) => (
                <>
                    <input type="hidden" name="roles-shown" value="1" />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Full name" name="name" defaultValue={v?.name} required maxLength={120} />
                        <TextField label="Work email" name="email" type="email" defaultValue={v?.email} required maxLength={200} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Job title" name="title" defaultValue={v?.title} required maxLength={80} hint="For example Behavior consultant" />
                        <ChoiceField label="Supervisor" name="supervisorId" options={supervisorOptions(people)} defaultValue={v?.supervisorId ?? ""} />
                    </div>
                    <CheckboxesField legend="Roles" name="roles" options={words.staffRole} checked={v ? picked(v.roles) : ["consultant"]} />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Region" name="region" defaultValue={v?.region} maxLength={40} />
                        <TextField label="Start date" name="startDate" type="date" defaultValue={v?.startDate ?? today()} />
                    </div>
                </>
            )}
        </FormDialog>
    );
}

export function ContactDialog({ person }: { person: StaffDetail }) {
    return (
        <FormDialog
            trigger={<Button aria-label="Edit contact details">Edit</Button>}
            title="Contact and languages"
            action={updateStaff.bind(null, person.id)}
            submitLabel="Save"
        >
            {(v) => (
                <>
                    <input type="hidden" name="languages-shown" value="1" />
                    <TextField label="Full name" name="name" defaultValue={v?.name ?? person.name} required maxLength={120} />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Work email" name="email" type="email" defaultValue={v?.email ?? person.email} required maxLength={200} />
                        <TextField label="Phone" name="phone" type="tel" defaultValue={v?.phone ?? person.phone} maxLength={40} />
                    </div>
                    <MultiSelectField label="Languages" name="languages" options={words.language} defaultValue={v ? picked(v.languages) : person.languages} placeholder="Type a language" />
                    <TextField label="Start date" name="startDate" type="date" defaultValue={v?.startDate ?? person.startDate} />
                </>
            )}
        </FormDialog>
    );
}

export function RoleDialog({ person, people }: { person: StaffDetail; people: StaffMember[] }) {
    return (
        <FormDialog
            trigger={<Button aria-label="Edit role and team">Edit</Button>}
            title="Role and team"
            description="Roles decide what this person can open, and which credentials they must keep current."
            action={updateStaff.bind(null, person.id)}
            submitLabel="Save"
        >
            {(v) => (
                <>
                    <input type="hidden" name="roles-shown" value="1" />
                    <TextField label="Job title" name="title" defaultValue={v?.title ?? person.title} required maxLength={80} />
                    <CheckboxesField legend="Roles" name="roles" options={words.staffRole} checked={v ? picked(v.roles) : person.roles} />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <ChoiceField label="Supervisor" name="supervisorId" options={supervisorOptions(people, person.id)} defaultValue={v?.supervisorId ?? person.supervisor?.id ?? ""} />
                        <TextField label="Region" name="region" defaultValue={v?.region ?? person.region} maxLength={40} />
                    </div>
                    <TextField label="Payroll ID" name="payrollId" defaultValue={v?.payrollId ?? person.payrollId} mono maxLength={40} hint="The ID your payroll system knows this person by. It goes on each row of the payroll file" />
                </>
            )}
        </FormDialog>
    );
}

/**
 * STAFF-02: add a credential, or renew one. Renewing keeps the old card on
 * file: the new one is added beside it.
 */
export function CredentialDialog({
    person,
    types,
    renew,
    label,
}: {
    person: StaffDetail;
    types: CredentialType[];
    /** The credential type being renewed or first added; leave out to choose any type. */
    renew?: CredentialType;
    label: string;
}) {
    const [typeId, setTypeId] = useState(renew?.id ?? types[0]?.id ?? "");
    const type = renew ?? types.find((t) => t.id === typeId);
    const selectId = useId();
    return (
        <FormDialog
            trigger={<Button color={"secondary"} variant="soft" size={renew ? "sm" : undefined} aria-label={renew ? `${label} ${renew.name}` : undefined}>{label}</Button>}
            title={renew ? `${label} ${renew.name}` : "Add a credential"}
            description={renew && label === "Renew" ? "Copy the details from the new card. The old one stays on file." : "Copy the details from the card or certificate."}
            action={addCredential.bind(null, person.id)}
            submitLabel="Save credential"
        >
            {(v) => (
                <>
                    {renew ? (
                        <input type="hidden" name="credentialTypeId" value={renew.id} />
                    ) : (
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={selectId}>Credential</Label>
                            <NativeSelect key={v?.credentialTypeId ?? ""} id={selectId} name="credentialTypeId" defaultValue={v?.credentialTypeId ?? typeId} onChange={(e) => setTypeId(e.target.value)}>
                                {types.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                            </NativeSelect>
                        </div>
                    )}
                    <TextField label="Number" name="number" defaultValue={v?.number} mono maxLength={40} hint="Certificate or card number, if it has one" />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <TextField label="Issue date" name="issuedOn" type="date" defaultValue={v?.issuedOn} />
                        {type?.expires !== false ? (
                            <TextField label="Expiry date" name="expiresOn" type="date" defaultValue={v?.expiresOn} required />
                        ) : (
                            <p className="self-end pb-2 text-secondary">{type.name} does not expire.</p>
                        )}
                    </div>
                </>
            )}
        </FormDialog>
    );
}

/**
 * Deactivate or reactivate (flow 10). Deactivating asks first: their clients
 * and the people who report to them become unassigned.
 */
export function StaffStatusMenu({ person }: { person: StaffDetail }) {
    const set = updateStaff.bind(null, person.id);
    const [state, formAction, pending] = useActionState(set, initialFormState);
    const [, startTransition] = useTransition();
    const [confirming, setConfirming] = useState(false);
    const reactivate = () => {
        const form = new FormData();
        form.set("active", "true");
        startTransition(() => formAction(form));
    };
    const loose = [
        person.clients.length ? `${person.clients.length} client${person.clients.length === 1 ? "" : "s"}` : "",
        person.reports.length ? `${person.reports.length} ${person.reports.length === 1 ? "person who reports" : "people who report"} to them` : "",
    ].filter(Boolean);
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger>
                    <Button loading={pending}>
                        Change status
                        <ChevronDown aria-hidden />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    {person.active ? (
                        <DropdownMenuItem onClick={() => setConfirming(true)}>Deactivate…</DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem onClick={reactivate}>Reactivate</DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
            <FormDialog
                open={confirming}
                onOpenChange={setConfirming}
                title={`Deactivate ${person.name}?`}
                description={
                    loose.length
                        ? `Their ${loose.join(" and ")} become unassigned until you reassign them. Their records and notes are kept.`
                        : "They can no longer sign in. Their records and notes are kept, and they can be reactivated."
                }
                action={set}
                submitLabel="Deactivate"
                size="sm"
            >
                {() => <input type="hidden" name="active" value="false" />}
            </FormDialog>
        </>
    );
}

/** The months a new target can start: this month and the next 12, as "January 2027". */
function targetMonths(): Record<string, string> {
    const next = monthTabs(`${Number(today().slice(0, 4)) + 1}${today().slice(4, 7)}`, 13).reverse();
    return Object.fromEntries(next.map((m) => [m, monthLabel(m)]));
}

/** DASH-04: set the hours a month this person should deliver, from a month on. */
export function HourTargetDialog({ person, current }: { person: StaffDetail; current: number | null }) {
    const months = targetMonths();
    return (
        <FormDialog
            trigger={<Button size="sm" aria-label={current === null ? "Set hour target" : "Change hour target"}>{current === null ? "Set" : "Change"}</Button>}
            title="Hour target"
            description={`Hours a month ${person.name} should deliver. It holds from the month you choose until a newer target starts. Earlier months keep their target.`}
            action={setHourTarget.bind(null, person.id)}
            submitLabel="Save target"
            size="sm"
        >
            {(v) => (
                <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Hours a month" name="hours" inputMode="decimal" defaultValue={v?.hours ?? (current === null ? "" : String(current))} required hint="0 stops the target" />
                    <ChoiceField label="Starting" name="startsOn" options={months} defaultValue={v?.startsOn ?? Object.keys(months)[0]!} />
                </div>
            )}
        </FormDialog>
    );
}
