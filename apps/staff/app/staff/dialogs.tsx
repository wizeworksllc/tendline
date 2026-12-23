"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { Alert, Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { CredentialType, StaffDetail, StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, MultiSelectField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { PhotoMenu } from "@/components/photo-dialog";
import { FieldPair, FormSection } from "@/components/record-parts";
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

/**
 * STAFF-01 (D-131): add a staff member. Eight fields, so a form page, not a dialog. A good save opens
 * their record; `back` is where Cancel goes (Staff, or Settings: Users and roles).
 */
export function AddStaffForm({ people, back }: { people: StaffMember[]; back: string }) {
    const { t: words, terms } = useWords();
    const t = words.visits.staff;
    const m = words.visits.member;
    return (
        <PageForm action={createStaff} submitLabel={t.add} cancelHref={back} done={back}>
            {(v) => (
                <>
                    <input type="hidden" name="roles-shown" value="1" />
                    <FormSection id="add-staff-contact" title={m.contact}>
                        <FieldPair>
                            <TextField label={t.fullName} name="name" defaultValue={v?.name} required maxLength={120} />
                            <TextField label={t.email} name="email" type="email" defaultValue={v?.email} required maxLength={200} />
                        </FieldPair>
                        <DateTextField mode="pick" label={t.startDate} name="startDate" defaultValue={v?.startDate ?? today()} />
                        <CheckboxesField legend={t.inviteLegend} name="invite" options={{ now: t.inviteNow }} checked={v ? picked(v.invite) : ["now"]} />
                    </FormSection>
                    <FormSection id="add-staff-role" title={m.roleAndTeam} lede={t.roleText}>
                        <TextField label={t.jobTitle} name="title" defaultValue={v?.title} required maxLength={80} hint={t.jobHint} />
                        {/* PLAT-01: no role is assumed; each one gives access, so each is chosen. */}
                        <CheckboxesField legend={t.roles} name="roles" options={terms.staffRole} checked={v ? picked(v.roles) : []} />
                        <FieldPair>
                            <ChoiceField label={t.supervisor} name="supervisorId" options={supervisorOptions(t, people)} defaultValue={v?.supervisorId ?? ""} />
                            <TextField label={t.region} name="region" defaultValue={v?.region} maxLength={40} />
                        </FieldPair>
                    </FormSection>
                </>
            )}
        </PageForm>
    );
}

/**
 * STAFF-01 (D-131): a staff member's contact details and role on one form page,
 * the fields the Contact and Role and team cards show. Five fields or more, so
 * a page, not a dialog.
 */
export function StaffForm({ person, people }: { person: StaffDetail; people: StaffMember[] }) {
    const { t: words, terms } = useWords();
    const t = words.visits.staff;
    const m = words.visits.member;
    const r = words.office.records.staff;
    const back = `/staff/${person.id}`;
    return (
        <PageForm action={updateStaff.bind(null, person.id)} submitLabel={r.save} cancelHref={back} done={back}>
            {(v) => (
                <>
                    <input type="hidden" name="languages-shown" value="1" />
                    <input type="hidden" name="roles-shown" value="1" />
                    <FormSection id="staff-contact" title={m.contact}>
                        <TextField label={t.fullName} name="name" defaultValue={v?.name ?? person.name} required maxLength={120} />
                        <FieldPair>
                            <TextField label={t.email} name="email" type="email" defaultValue={v?.email ?? person.email} required maxLength={200} />
                            <TextField label={t.phone} name="phone" type="tel" defaultValue={v?.phone ?? person.phone} maxLength={40} />
                        </FieldPair>
                        <MultiSelectField label={t.languages} name="languages" options={terms.language} defaultValue={v ? picked(v.languages) : person.languages} placeholder={t.typeLanguage} />
                        <DateTextField mode="pick" label={t.startDate} name="startDate" defaultValue={v?.startDate ?? person.startDate} />
                    </FormSection>
                    <FormSection id="staff-role" title={m.roleAndTeam} lede={t.roleText}>
                        <TextField label={t.jobTitle} name="title" defaultValue={v?.title ?? person.title} required maxLength={80} />
                        <CheckboxesField legend={t.roles} name="roles" options={terms.staffRole} checked={v ? picked(v.roles) : person.roles} />
                        <FieldPair>
                            <ChoiceField label={t.supervisor} name="supervisorId" options={supervisorOptions(t, people, person.id)} defaultValue={v?.supervisorId ?? person.supervisor?.id ?? ""} />
                            <TextField label={t.region} name="region" defaultValue={v?.region ?? person.region} maxLength={40} />
                        </FieldPair>
                        <TextField label={t.payrollId} name="payrollId" defaultValue={v?.payrollId ?? person.payrollId} mono maxLength={40} hint={t.payrollHint} />
                        <TextField label={t.commute} name="commuteMiles" inputMode="decimal" maxLength={5} defaultValue={v?.commuteMiles ?? String(person.commuteMiles)} hint={t.commuteHint} />
                        <ChoiceField label={words.language.titleForm} name="titleForm" options={words.language.titleForms} defaultValue={v?.titleForm ?? person.titleForm} hint={words.language.titleFormLede} />
                    </FormSection>
                </>
            )}
        </PageForm>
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
 * D-131: the header's More menu: the photo (PLAT-12), then the status changes,
 * which are rare (flow 10). Deactivating asks first, last and in red: their
 * clients and the people who report to them become unassigned.
 */
export function StaffMore({ person }: { person: StaffDetail }) {
    const words = useWords().t;
    const t = words.visits.staff;
    const keep = words.office.records.staff.keep;
    const set = updateStaff.bind(null, person.id);
    const leave = deactivateStaff.bind(null, person.id);
    const [state, formAction] = useActionState(guardAction(set), initialFormState);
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
            <PhotoMenu
                whose={{ owner: "staff", id: person.id, name: person.name, photoId: person.photoId }}
                items={[
                    ...(person.leavesOn ? [{ label: t.takeBack, onSelect: stay }] : []),
                    person.active ? { label: t.deactivateMenu, onSelect: () => setConfirming(true), danger: true } : { label: t.reactivate, onSelect: reactivate },
                ]}
            />
            {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
            <FormDialog
                open={confirming}
                onOpenChange={setConfirming}
                title={t.deactivateTitle(person.name)}
                description={[loose.length ? t.unassigned(loose) : t.noLoose, booked.length ? t.stayBooked(booked, person.upcoming.onCallShifts > 0) : ""].filter(Boolean).join(" ")}
                action={leave}
                submitLabel={t.deactivate}
                closeLabel={keep}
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
            title={current === null ? t.setTargetLabel : t.changeTargetLabel}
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
