"use client";

import { useState } from "react";
import { Checkbox } from "@wizeworks/silicaui-react";
import {
  CLIENT_SERVICES, CONTACT_METHODS, CONTACT_RELATIONSHIPS, GOAL_DIRECTIONS, GOAL_METHODS, LANGUAGES,
  type ClientContact, type ClientDetail, type ClientService, type Goal, type Language,
} from "@tendline/contracts";
import { CheckboxesField, ChoiceField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { today } from "@/lib/format";
import { addAuthorization, updateClient } from "../actions";
import { centerOptions, type CenterOption, type ServiceOption } from "../dialogs";
import { saveContact } from "../people-actions";
import { addGoal, editGoal } from "./(record)/goals/actions";

/** Words for each value, in the list's own order. */
const named = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

/** CLIENT-01, CLIENT-09 (D-131): who the individual is, where they live and who pays: a form page, not a dialog. */
export function ProfileForm({ client, centers, facilities }: { client: ClientDetail; centers: CenterOption[]; facilities: { id: string; name: string }[] }) {
  const { t, terms } = useWords();
  const w = t.clients.dialogs;
  const p = t.clients.profile;
  const k = t.clients.field;
  const back = `/individuals/${client.id}/profile`;
  return (
    <PageForm action={updateClient.bind(null, client.id)} submitLabel={w.saveProfile} cancelHref={back} done={back}>
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <FormSection id="profile-about" title={p.about}>
            <FieldPair>
              <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName ?? client.firstName} required maxLength={80} />
              <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName ?? client.lastName} required maxLength={80} />
            </FieldPair>
            <TextField label={w.goesBy} name="preferredName" defaultValue={v?.preferredName ?? client.preferredName} maxLength={80} />
            <FieldPair>
              <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v?.dob ?? client.dob} required />
              <TextField label={k.uci} name="uci" defaultValue={v?.uci ?? client.uci} mono maxLength={7} hint={w.uciHint} />
            </FieldPair>
            <ChoiceField label={k.language} name="language" options={terms.language} defaultValue={v?.language ?? client.language} />
          </FormSection>
          <FormSection id="profile-home" title={p.home}>
            <TextField label={k.address} name="addressLine" defaultValue={v?.addressLine ?? client.addressLine} maxLength={200} />
            <FieldPair>
              <TextField label={k.city} name="city" defaultValue={v?.city ?? client.city} maxLength={80} />
              <TextField label={k.zip} name="zip" defaultValue={v?.zip ?? client.zip} mono maxLength={10} />
            </FieldPair>
            {/* VISIT-10: a visit there checks in by the facility's address, with no card. */}
            <ChoiceField
              label={k.facility}
              name="facilityId"
              options={{ "": t.common.none, ...Object.fromEntries(facilities.map((f) => [f.id, f.name])) }}
              defaultValue={v?.facilityId ?? client.facility?.id ?? ""}
              hint={w.facilityHint}
            />
          </FormSection>
          <FormSection id="profile-services" title={p.services} lede={w.servicesLede}>
            <ChoiceField label={k.regionalCenter} name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? client.regionalCenter.id} />
            <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : client.services} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/** AUTH-01 (D-131): five fields, so a form page. Services are limited to the individual's Regional Center (AUTH-02). */
export function AuthorizationForm({ clientId, services }: { clientId: string; services: ServiceOption[] }) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  const k = t.clients.field;
  const back = `/individuals/${clientId}/authorizations`;
  return (
    <PageForm action={addAuthorization.bind(null, clientId)} submitLabel={w.addAuthorization} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="auth-service" title={w.authService}>
            <ChoiceField
              label={k.service}
              name="vendorServiceId"
              options={Object.fromEntries(services.map((s) => [s.id, s.label]))}
              defaultValue={v?.vendorServiceId ?? services[0]?.id ?? ""}
            />
            <TextField label={w.authNumber} name="number" defaultValue={v?.number} required mono maxLength={30} />
          </FormSection>
          <FormSection id="auth-terms" title={w.authTerms}>
            <TextField label={w.unitsAuthorized} name="unitsAuthorized" defaultValue={v?.unitsAuthorized} required mono inputMode="decimal" hint={w.unitsHint} />
            <FieldPair>
              <DateTextField mode="pick" label={w.startDate} name="startDate" defaultValue={v?.startDate ?? today()} required />
              <DateTextField mode="pick" label={w.endDate} name="endDate" defaultValue={v?.endDate} required />
            </FieldPair>
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/**
 * CLIENT-01 (D-131): add a contact, or change one, on its own page. A release
 * date is asked for only from someone who does not speak for the individual. A
 * new contact starts in the individual's home language: the family most often shares it.
 */
export function ContactForm({ clientId, contact, homeLanguage }: { clientId: string; contact?: ClientContact; homeLanguage: Language }) {
  const { t, terms } = useWords();
  const w = t.clients.contacts;
  const k = t.clients.field;
  const back = `/individuals/${clientId}/contacts`;
  return (
    <PageForm action={saveContact.bind(null, clientId, contact?.id ?? null)} submitLabel={contact ? w.save : w.add} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="contact-who" title={w.whoSection}>
            <WhoFields v={v} contact={contact} />
            <TextField label={w.detail} name="detail" defaultValue={v?.detail ?? contact?.detail} maxLength={120} hint={w.detailHint} />
          </FormSection>
          <FormSection id="contact-reach" title={w.reachSection} lede={w.dialogText}>
            <FieldPair>
              <TextField label={k.phone} name="phone" type="tel" defaultValue={v?.phone ?? contact?.phone} maxLength={20} />
              <TextField label={k.email} name="email" type="email" defaultValue={v?.email ?? contact?.email} maxLength={254} />
            </FieldPair>
            <ChoiceField label={k.language} name="language" options={named(LANGUAGES, terms.language)} defaultValue={v?.language ?? contact?.language ?? homeLanguage} />
            <CheckboxesField legend={w.reachedBy} name="contactBy" options={named(CONTACT_METHODS, terms.contactMethod)} checked={v ? picked(v.contactBy) : (contact?.contactBy ?? ["call"])} />
          </FormSection>
          <FormSection id="contact-release" title={w.releaseSection}>
            <DateTextField mode="pick" label={w.releaseEnds} name="releaseExpiresOn" defaultValue={v?.releaseExpiresOn ?? contact?.releaseExpiresOn} hint={w.releaseHint} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/** Name and relationship, and for a facility contact the house manager tick (PORTAL-04). */
function WhoFields({ v, contact }: { v: Record<string, string> | null; contact?: ClientContact }) {
  const { t, terms } = useWords();
  const w = t.clients.contacts;
  const [relationship, setRelationship] = useState(v?.relationship ?? contact?.relationship ?? "parent");
  return (
    <>
      <FieldPair>
        <TextField label={t.clients.field.name} name="name" defaultValue={v?.name ?? contact?.name} maxLength={120} required />
        <ChoiceField label={w.relationship} name="relationship" options={named(CONTACT_RELATIONSHIPS, terms.contactRelationship)} defaultValue={relationship} onChange={setRelationship} />
      </FieldPair>
      {relationship === "facility" && (
        <div className="flex flex-col gap-1">
          <Checkbox name="houseManager" value="yes" defaultChecked={v ? v.houseManager === "yes" : (contact?.houseManager ?? false)} color="primary">
            {w.houseManager}
          </Checkbox>
          <p className="field-description ps-7">{w.houseManagerHint}</p>
        </div>
      )}
    </>
  );
}

/**
 * GOAL-01 (D-131): add a goal or change one, on its own page. A goal with data
 * keeps its method: its values would mean something else. A new goal offers the
 * individual's own services, else every service.
 */
export function GoalForm({ clientId, goal, services, hasData }: { clientId: string; goal: Goal | null; services: readonly ClientService[]; hasData: boolean }) {
  const { t, terms } = useWords();
  const w = t.clinical.goals;
  const methods = hasData && goal ? [goal.method] : GOAL_METHODS;
  const offered = goal ? CLIENT_SERVICES : services.length ? services : CLIENT_SERVICES;
  const serviceList = goal && !offered.includes(goal.service) ? [goal.service, ...offered] : offered;
  const back = goal ? `/individuals/${clientId}/goals/${goal.id}` : `/individuals/${clientId}/goals`;
  return (
    <PageForm
      action={goal ? editGoal.bind(null, clientId, goal.id) : addGoal.bind(null, clientId)}
      submitLabel={goal ? w.save : w.add}
      cancelHref={back}
      done={back}
    >
      {(v) => (
        <>
          <FormSection id="goal-what" title={w.whatSection}>
            <TextField label={w.name} name="name" defaultValue={v?.name ?? goal?.name} hint={w.nameHint} maxLength={200} required />
            <TextField label={w.measure} name="measure" defaultValue={v?.measure ?? goal?.measure} hint={w.measureHint} maxLength={300} required />
            <ChoiceField label={w.service} name="service" options={named(serviceList, terms.service)} defaultValue={v?.service ?? goal?.service ?? serviceList[0] ?? ""} />
          </FormSection>
          <FormSection id="goal-target" title={w.targetSection} lede={hasData && goal ? w.methodKept : undefined}>
            <ChoiceField label={w.method} name="method" options={named(methods, terms.goalMethod)} defaultValue={v?.method ?? goal?.method ?? "count"} />
            <FieldPair>
              <ChoiceField label={w.direction} name="direction" options={named(GOAL_DIRECTIONS, terms.goalDirection)} defaultValue={v?.direction ?? goal?.direction ?? "at_least"} />
              <TextField label={w.target} name="target" inputMode="decimal" defaultValue={v?.target ?? (goal ? String(goal.target) : "")} hint={w.targetHint} required />
            </FieldPair>
            <TextField label={w.metAfter} name="metAfter" inputMode="numeric" defaultValue={v?.metAfter ?? String(goal?.metAfter ?? 3)} hint={w.metAfterHint} required />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
