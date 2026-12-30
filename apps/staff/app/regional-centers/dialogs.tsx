"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, List, ListRow } from "@wizeworks/silicaui-react";
import { worksheetFits, type CenterPage, type RegionalCenter, type UnitRounding, type WorksheetGrouping } from "@tendline/contracts";
import { ChevronRight, Contact } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
import { ConfirmButton } from "@/components/confirm-button";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { ChoiceField, FormDialog, TextAreaField, TextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { useOpenLink } from "@/lib/use-open-link";
import { confirmLayout, createRegionalCenter, saveContacts, saveDetails, saveInvoicing, setCenterActive } from "./actions";
import { OPEN, shortOf } from "./centers";
import { NewServiceFields } from "./service-dialogs";

type Sent = Record<string, string> | null;

function NameFields({ v, c }: { v: Sent; c?: RegionalCenter }) {
  const w = useWords().t.office.centers.form;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
      <TextField label={w.name} name="name" defaultValue={v?.name ?? c?.name} required maxLength={200} />
      <TextField label={w.shortName} name="shortName" defaultValue={v?.shortName ?? c?.shortName} maxLength={20} />
    </div>
  );
}

/** PLAT-07 (D-114, D-131): a center and the first service it pays for, in one step. Nine fields, in a modal (D-152). */
export function AddCenterForm() {
  const { t, terms } = useWords();
  const w = t.office.centers.form;
  return (
    <PageForm action={createRegionalCenter} submitLabel={w.add} done="/regional-centers">
      {(v) => (
        <>
          <FormSection id="new-center" title={w.aboutCenter}>
            <NameFields v={v} />
            <FieldPair>
              <TextField label={w.counties} name="counties" defaultValue={v?.counties} hint={w.countiesHint} />
              <ChoiceField label={w.method} name="invoiceMethod" options={terms.invoiceMethod} defaultValue={v?.invoiceMethod ?? "ebilling"} />
            </FieldPair>
          </FormSection>
          <FormSection id="new-center-service" title={w.firstService} lede={w.firstServiceText}>
            <NewServiceFields v={v} at="first-" optional />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/** D-131: the header's Edit: the center's name and counties, three fields, in a dialog. */
export function CenterEdit({ center: c, ...control }: { center: CenterPage; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { t } = useWords();
  const w = t.office.centers;
  return (
    <FormDialog {...(control.onOpenChange ? control : { trigger: <Button>{t.common.edit}</Button> })} title={w.editDetails} description={c.name} action={saveDetails.bind(null, c.id)} submitLabel={w.form.saveDetails}>
      {(v) => (
        <>
          <NameFields v={v} c={c} />
          <TextField label={w.form.counties} name="counties" defaultValue={v?.counties ?? c.counties.join(", ")} hint={w.form.countiesHint} />
        </>
      )}
    </FormDialog>
  );
}

/** The header's More: Edit and the worksheet when the header has no room (`worksheet`), then whether the center is used at all, a rare change. Stopping asks first, in red. */
export function CenterMenu({ center: c, worksheet = null }: { center: CenterPage; worksheet?: string | null }) {
  const { t } = useWords();
  const w = t.office.centers;
  const [stopping, setStopping] = useState(false);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <MoreMenu
        label={t.common.more}
        items={[
          ...(worksheet ? [{ label: t.common.edit, onSelect: () => setEditing(true) }, { label: w.openWorksheet, onSelect: () => router.push(worksheet) }] : []),
          c.active
            ? { label: w.stop.item, onSelect: () => setStopping(true), danger: true }
            : { label: w.stop.again, onSelect: () => start(async () => { await setCenterActive(c.id, true); router.refresh(); }) },
        ]}
      />
      {worksheet && <CenterEdit center={c} open={editing} onOpenChange={setEditing} />}
      <ConfirmButton
        open={stopping}
        onOpenChange={setStopping}
        title={w.stop.title(shortOf(c))}
        lines={[
          { tone: "main", result: w.stop.noNew, detail: w.stop.noNewText },
          { tone: "none", result: w.stop.kept, detail: w.stop.keptText },
        ]}
        confirmLabel={w.stop.confirm}
        pendingLabel={w.stop.pending}
        cancelLabel={w.stop.keep}
        run={() => setCenterActive(c.id, false)}
      />
    </>
  );
}

/** A card's Edit. The dialog puts its own click on the button, so this hands back the button itself, not a component around it. */
const editButton = (edit: string, of: string) => <Button size="sm" className="max-sm:min-h-11" aria-label={`${edit}: ${of}`}>{edit}</Button>;

/**
 * PLAT-07, D-102 (D-131): the vendor services contact and where special
 * incident reports go: five fields, in a modal (D-152). To do's "Add contact" opens it.
 */
export function ContactsForm({ center: c, back }: { center: RegionalCenter; back: string }) {
  const { t } = useWords();
  const w = t.office.centers.form;
  return (
    <PageForm action={saveContacts.bind(null, c.id)} submitLabel={w.saveContacts} done={back}>
      {(v) => (
        <>
          <FormSection id="center-vendor" title={w.vendorName}>
            <FieldPair>
              <TextField label={w.name} name="vendorContactName" defaultValue={v?.vendorContactName ?? c.vendorContactName} maxLength={120} />
              <TextField label={w.phone} name="vendorContactPhone" type="tel" defaultValue={v?.vendorContactPhone ?? c.vendorContactPhone} maxLength={40} />
            </FieldPair>
          </FormSection>
          <FormSection id="center-incidents" title={w.incidents} lede={w.incidentsText}>
            <FieldPair>
              <TextField label={w.phone} name="sirPhone" type="tel" defaultValue={v?.sirPhone ?? c.sirPhone} maxLength={40} />
              <TextField label={w.faxLabel} name="sirFax" type="tel" defaultValue={v?.sirFax ?? c.sirFax} maxLength={40} />
            </FieldPair>
            <TextField label={w.formUrl} name="sirFormUrl" defaultValue={v?.sirFormUrl ?? c.sirFormUrl} hint={w.formUrlHint} maxLength={500} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/** BILL-01: how the center is invoiced, with the notes billing sees on its worksheet. */
export function InvoicingDialog({ center: c }: { center: RegionalCenter }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const was = { invoiceMethod: c.invoiceMethod, worksheetGrouping: c.worksheetGrouping, unitRounding: c.unitRounding };
  return (
    <FormDialog trigger={editButton(t.common.edit, w.invoicing)} title={t.office.records.center.invoicingTitle} description={`${shortOf(c)}. ${w.form.invoicingText}`} action={saveInvoicing.bind(null, c.id, was)} submitLabel={t.office.records.center.saveInvoicing}>
      {(v) => (
        <>
          <ChoiceField label={w.form.method} name="invoiceMethod" options={terms.invoiceMethod} defaultValue={v?.invoiceMethod ?? c.invoiceMethod} />
          <ChoiceField label={w.lines} name="worksheetGrouping" options={terms.grouping} defaultValue={v?.worksheetGrouping ?? c.worksheetGrouping} />
          <ChoiceField label={w.rounding} name="unitRounding" options={terms.rounding} defaultValue={v?.unitRounding ?? c.unitRounding} />
          <ChoiceField label={w.unitsPeriod} name="unitsPeriod" options={terms.unitsPeriod} defaultValue={v?.unitsPeriod ?? c.unitsPeriod} hint={w.form.unitsPeriodHint} />
          <TextAreaField label={w.notes} name="ebillingNotes" defaultValue={v?.ebillingNotes ?? c.ebillingNotes} maxLength={2000} rows={4} hint={w.form.notesHint} />
        </>
      )}
    </FormDialog>
  );
}

/** One thing to compare, with its number. */
function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-base-200 pt-4 first:border-0 first:pt-0">
      <span aria-hidden className="grid size-7 flex-none place-items-center rounded-full bg-base-200 text-sm font-semibold">{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <span className="font-semibold">{title}</span>
        {children}
      </div>
    </li>
  );
}

/** The three things to compare. Mounted each time the form opens, so it starts from what is saved now. */
function Compare({ v, c }: { v: Sent; c: CenterPage }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const [grouping, setGrouping] = useState((v?.worksheetGrouping as WorksheetGrouping | undefined) ?? c.worksheetGrouping);
  const [rounding, setRounding] = useState((v?.unitRounding as UnitRounding | undefined) ?? c.unitRounding);
  const cannot = (
    <PageNote color="warning" role="status">
      <span>{w.check.cannot}</span>
    </PageNote>
  );
  return (
    <ol className="flex flex-col gap-4">
      <Step n={1} title={w.check.columns} />
      <Step n={2} title={w.check.lines}>
        <ChoiceField label={w.lines} name="worksheetGrouping" options={terms.grouping} defaultValue={v?.worksheetGrouping ?? c.worksheetGrouping} onChange={(x) => setGrouping(x as WorksheetGrouping)} />
        {!worksheetFits({ worksheetGrouping: grouping, unitRounding: "per_visit" }) && cannot}
      </Step>
      <Step n={3} title={w.check.rounding}>
        <ChoiceField label={w.rounding} name="unitRounding" options={terms.rounding} defaultValue={v?.unitRounding ?? c.unitRounding} onChange={(x) => setRounding(x as UnitRounding)} />
        {!worksheetFits({ worksheetGrouping: "client_authorization", unitRounding: rounding }) && cannot}
      </Step>
    </ol>
  );
}

/**
 * BILL-01 (D-114): put the worksheet beside a real invoice. "?open=layout"
 * opens it. What the worksheet can't do yet is said at once, and the API
 * refuses it too, so nobody marks a layout checked that does not match.
 */
export function LayoutDialog({ center: c, month, sheet }: { center: CenterPage; month: string; sheet: string }) {
  const { t, terms } = useWords();
  const w = t.office.centers;
  const [open, setOpen] = useOpenLink(OPEN.layout);
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      title={w.check.title}
      description={c.invoiceMethod === "paper" ? w.check.paperText(shortOf(c), month) : w.check.text(shortOf(c), terms.invoiceMethod[c.invoiceMethod], month)}
      action={confirmLayout.bind(null, c.id, c.today)}
      submitLabel={w.check.matches}
      aside={<a href={sheet} target="_blank" rel="noopener" className="btn max-sm:w-full">{w.openWorksheet}</a>}
    >
      {(v) => (
        <>
          <Compare v={v} c={c} />
          <p className="text-sm text-secondary">{w.check.different}</p>
        </>
      )}
    </FormDialog>
  );
}

/** The Service Coordinators named on this center's active individuals, behind one row of "Who to call". */
export function CoordinatorsRow({ people }: { people: CenterPage["coordinators"] }) {
  const { t } = useWords();
  const w = t.office.centers;
  return (
    <ViewDialog
      trigger={
        <button type="button" className="flex w-full items-center gap-3 rounded-field text-start">
          <Contact aria-hidden className="flex-none" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">{w.coordinatorsN(people.length)}</span>
            <span className="text-sm text-secondary">{w.coordinatorsText}</span>
          </span>
          <ChevronRight aria-hidden className="flex-none" />
        </button>
      }
      title={w.coordinatorsN(people.length)}
      description={w.coordinatorsFrom}
    >
      <List className="max-h-[60dvh] overflow-y-auto">
        {people.map((p) => (
          <ListRow key={p.name} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-2.5">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">{p.name}</span>
              {p.email && <a href={`mailto:${p.email}`} className="link link-primary break-all">{p.email}</a>}
              {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{p.phone}</a>}
            </span>
            <span className="text-secondary tabular-nums">{w.individualsN(p.clients)}</span>
          </ListRow>
        ))}
      </List>
    </ViewDialog>
  );
}

/** "Check layout", or "Check again", in "How you invoice". */
export function CheckLayoutLink({ id, checked }: { id: string; checked: boolean }) {
  const w = useWords().t.office.centers;
  return (
    <Link href={`/regional-centers/${id}?open=${OPEN.layout}`} scroll={false} className="link link-primary whitespace-nowrap">
      {checked ? w.checkAgain : w.badge.layout}
    </Link>
  );
}
