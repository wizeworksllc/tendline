"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { Alert, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { CredentialType, StaffDetail, StaffMember } from "@tendline/contracts";
import { ChevronDown } from "@tendline/ui/icons";
import { CheckboxesField, ChoiceField, FormDialog, MultiSelectField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import type { StaffWords } from "@tendline/i18n";
import { useWords } from "@/components/lang";
import { today } from "@/lib/format";
import { monthTabs } from "@/lib/billing";
import { addCredential, createStaff, deactivateStaff, setHourTarget, updateStaff } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";


/** Who can supervise: active BCBAs, Operations and Owners, never the person themself. */
const supervisorOptions = (t: StaffWords["visits"]["staff"], people: StaffMember[], self?: string) => ({
    "": t.noSupervisor,
    ...Object.fromEntries(
        people
            .filter((p) => p.id !== self && p.roles.some((r) => r === "bcba" || r === "operations" || r === "owner"))
            .map((p) => [p.id, `${p.name}, ${p.title}`]),
    ),
});

/** STAFF-01: the list's one primary action. */
export function AddStaffDialog({ people }: { people: StaffMember[] }) {
    const { t: words, terms } = useWords();
    const t = words.visits.staff;
    return (
        <FormDialog
            trigger={<Button color="primary">{t.add}</Button>}
            title={t.addTitle}
            description={t.addText}
            action={createStaff}
            submitLabel={t.add}
            size="lg"
        >
            {(v) => (
                <>
                    <input type="hidden" name="roles-shown" value="1" />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField label={t.fullName} name="name" defaultValue={v?.name} required maxLength={120} />
                        <TextField label={t.email} name="email" type="email" defaultValue={v?.email} required maxLength={200} />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField label={t.jobTitle} name="title" defaultValue={v?.title} required maxLength={80} hint={t.jobHint} />
                        <ChoiceField label={t.supervisor} name="supervisorId" options={supervisorOptions(t, people)} defaultValue={v?.supervisorId ?? ""} />
                    </div>
                    {/* PLAT-01: no role is assumed; each one gives access, so each is chosen. */}
                    <CheckboxesField legend={t.roles} name="roles" options={terms.staffRole} checked={v ? picked(v.roles) : []} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField label={t.region} name="region" defaultValue={v?.region} maxLength={40} />
                        <DateTextField mode="pick" label={t.startDate} name="startDate" defaultValue={v?.startDate ?? today()} />
                    </div>
                    <CheckboxesField legend={t.inviteLegend} name="invite" options={{ now: t.inviteNow }} checked={v ? picked(v.invite) : ["now"]} />
                </>
            )}
        </FormDialog>
    );
}

export function ContactDialog({ person }: { person: StaffDetail }) {
    const { t: words, terms } = useWords();
    const t = words.visits.staff;
    return (
        <FormDialog
            trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4" aria-label={t.editContact}>{words.common.edit}</Button>}
            title={t.contactTitle}
            action={updateStaff.bind(null, person.id)}
            submitLabel={words.common.save}
        >
            {(v) => (
                <>
                    <input type="hidden" name="languages-shown" value="1" />
                    <TextField label={t.fullName} name="name" defaultValue={v?.name ?? person.name} required maxLength={120} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <TextField label={t.email} name="email" type="email" defaultValue={v?.email ?? person.email} required maxLength={200} />
                        <TextField label={t.phone} name="phone" type="tel" defaultValue={v?.phone ?? person.phone} maxLength={40} />
                    </div>
                    <MultiSelectField label={t.languages} name="languages" options={terms.language} defaultValue={v ? picked(v.languages) : person.languages} placeholder={t.typeLanguage} />
                    <DateTextField mode="pick" label={t.startDate} name="startDate" defaultValue={v?.startDate ?? person.startDate} />
                </>
            )}
        </FormDialog>
    );
}

export function RoleDialog({ person, people }: { person: StaffDetail; people: StaffMember[] }) {
    const { t: words, terms } = useWords();
    const t = words.visits.staff;
    return (
        <FormDialog
            trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4" aria-label={t.editRole}>{words.common.edit}</Button>}
            title={t.roleTitle}
            description={t.roleText}
            action={updateStaff.bind(null, person.id)}
            submitLabel={words.common.save}
        >
            {(v) => (
                <>
                    <input type="hidden" name="roles-shown" value="1" />
                    <TextField label={t.jobTitle} name="title" defaultValue={v?.title ?? person.title} required maxLength={80} />
                    <CheckboxesField legend={t.roles} name="roles" options={terms.staffRole} checked={v ? picked(v.roles) : person.roles} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <ChoiceField label={t.supervisor} name="supervisorId" options={supervisorOptions(t, people, person.id)} defaultValue={v?.supervisorId ?? person.supervisor?.id ?? ""} />
                        <TextField label={t.region} name="region" defaultValue={v?.region ?? person.region} maxLength={40} />
                    </div>
                    <TextField label={t.payrollId} name="payrollId" defaultValue={v?.payrollId ?? person.payrollId} mono maxLength={40} hint={t.payrollHint} />
                    <TextField label={t.commute} name="commuteMiles" inputMode="decimal" maxLength={5} defaultValue={v?.commuteMiles ?? String(person.commuteMiles)} hint={t.commuteHint} />
                    <ChoiceField label={words.language.titleForm} name="titleForm" options={words.language.titleForms} defaultValue={v?.titleForm ?? person.titleForm} hint={words.language.titleFormLede} />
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
    const t = useWords().t.visits.staff;
    const [typeId, setTypeId] = useState(renew?.id ?? types[0]?.id ?? "");
    const type = renew ?? types.find((t) => t.id === typeId);
    const selectId = useId();
    return (
        <FormDialog
            trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4" aria-label={renew ? t.actOn(label, renew.name) : undefined}>{label}</Button>}
            title={renew ? t.actOn(label, renew.name) : t.addCredentialTitle}
            description={renew && label === t.renew ? t.renewText : t.addCredentialText}
            action={addCredential.bind(null, person.id)}
            submitLabel={t.saveCredential}
        >
            {(v) => (
                <>
                    {renew ? (
                        <input type="hidden" name="credentialTypeId" value={renew.id} />
                    ) : (
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={selectId}>{t.credential}</Label>
                            <NativeSelect key={v?.credentialTypeId ?? ""} id={selectId} name="credentialTypeId" defaultValue={v?.credentialTypeId ?? typeId} onChange={(e) => setTypeId(e.target.value)}>
                                {types.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                            </NativeSelect>
                        </div>
                    )}
                    <TextField label={t.number} name="number" defaultValue={v?.number} mono maxLength={40} hint={t.numberHint} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <DateTextField mode="type" label={t.issueDate} name="issuedOn" defaultValue={v?.issuedOn} />
                        {type?.expires !== false ? (
                            <DateTextField mode="pick" label={t.expiryDate} name="expiresOn" defaultValue={v?.expiresOn} required />
                        ) : (
                            <p className="self-end pb-2 text-secondary">{t.noExpiry(type.name)}</p>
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
    const t = useWords().t.visits.staff;
    const set = updateStaff.bind(null, person.id);
    const leave = deactivateStaff.bind(null, person.id);
    const [state, formAction, pending] = useActionState(guardAction(set), initialFormState);
    const [, startTransition] = useTransition();
    const [confirming, setConfirming] = useState(false);
    const reactivate = () => {
        const form = new FormData();
        form.set("active", "true");
        startTransition(() => formAction(form));
    };
    // D-59: they stay on as now, with no last day.
    const stay = () => {
        const form = new FormData();
        form.set("leavesOn", "");
        startTransition(() => formAction(form));
    };
    const loose = [
        person.clients.length ? t.looseClients(person.clients.length) : "",
        person.reports.length ? t.looseReports(person.reports.length) : "",
    ].filter(Boolean);
    // Booked work is not moved for them: say so, and what it means for the crisis line.
    const booked = [
        person.upcoming.visits ? t.bookedVisits(person.upcoming.visits) : "",
        person.upcoming.onCallShifts ? t.bookedShifts(person.upcoming.onCallShifts) : "",
    ].filter(Boolean);
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger>
                    <Button loading={pending}>
                        {t.changeStatus}
                        <ChevronDown aria-hidden />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    {person.leavesOn && <DropdownMenuItem onClick={stay}>{t.takeBack}</DropdownMenuItem>}
                    {person.active ? (
                        <DropdownMenuItem onClick={() => setConfirming(true)}>{t.deactivateMenu}</DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem onClick={reactivate}>{t.reactivate}</DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
            <FormDialog
                open={confirming}
                onOpenChange={setConfirming}
                title={t.deactivateTitle(person.name)}
                description={[loose.length ? t.unassigned(loose) : t.noLoose, booked.length ? t.stayBooked(booked, person.upcoming.onCallShifts > 0) : ""].filter(Boolean).join(" ")}
                action={leave}
                submitLabel={t.deactivate}
                size="sm"
            >
                {(v) => <DateTextField mode="pick" label={t.lastDay} name="leavesOn" defaultValue={v?.leavesOn ?? person.leavesOn ?? ""} hint={t.lastDayHint} />}
            </FormDialog>
        </>
    );
}

/** The months a new target can start: this month and the next 12, as "January 2027". */
function targetMonths(month: (yearMonth: string) => string): Record<string, string> {
    const next = monthTabs(`${Number(today().slice(0, 4)) + 1}${today().slice(4, 7)}`, 13).reverse();
    return Object.fromEntries(next.map((m) => [m, month(m)]));
}

/** DASH-04: set the hours a month this person should deliver, from a month on. */
export function HourTargetDialog({ person, current }: { person: StaffDetail; current: number | null }) {
    const { t: words, f } = useWords();
    const t = words.visits.staff;
    const months = targetMonths(f.month);
    return (
        <FormDialog
            trigger={<Button size="sm" className="max-sm:min-h-11 max-sm:px-4" aria-label={current === null ? t.setTargetLabel : t.changeTargetLabel}>{current === null ? t.setTarget : t.changeTarget}</Button>}
            title={t.targetTitle}
            description={t.targetText(person.name)}
            action={setHourTarget.bind(null, person.id)}
            submitLabel={t.saveTarget}
            size="sm"
        >
            {(v) => (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextField label={t.hoursAMonth} name="hours" inputMode="decimal" defaultValue={v?.hours ?? (current === null ? "" : String(current))} required hint={t.hoursHint} />
                    <ChoiceField label={t.starting} name="startsOn" options={months} defaultValue={v?.startsOn ?? Object.keys(months)[0]!} />
                </div>
            )}
        </FormDialog>
    );
}
