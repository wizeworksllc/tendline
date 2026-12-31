// One sample-row maker per tenant-owned table. A new table in schema app
// without an entry here fails the suite: isolation is proven for every table,
// not just the ones someone remembered.
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import {
  importMatches,
  agencySettings,
  specialReportEntries,
  specialReports,
  calendarConnections,
  calendarEventLinks,
  mileageRates,
  noteTemplates,
  notifications,
  contentItems,
  contentMedia,
  contentContactReads,
  contentPortalNotices,
  facilityShifts,
  visitSeries,
  visitGroups,
  staffAvailability,
  timeEntries,
  timeKinds,
  timeOff,
  timeOffKinds,
  timeOffPaid,
  clientAvailability,
  facilityHours,
  textsSent,
  storageSnapshots,
  payrollPushes,
  phoneCalls,
  planChangeRequests,
  clientPlaces,
  contentReads,
  contentVersions,
  individualNotes,
  noteAddenda,
  siteImages,
  websiteTeam,
  websiteBlocks,
  websiteServices,
  websiteTestimonials,
  websiteMessages,
  jobOpenings,
  reportSchedules,
  reportDeadlines,
  reportsDue,
  goals,
  goalChanges,
  supervisionNotes,
  supervisionPeople,
  supervisions,
  visitGoalData,
  renewalRequests,
  trips,
  approvals,
  auditEvents,
  authorizations,
  cards,
  clientContacts,
  clientDiagnoses,
  clientTeam,
  clients,
  courseDrafts,
  courseEnrollments,
  courseFiles,
  courseLessons,
  courses,
  documents,
  lessonCompletions,
  credentials,
  credentialTypes,
  profilePhotos,
  staffDocuments,
  checklistSteps,
  staffChecklistItems,
  crisisCalls,
  tasks,
  officeQuestions,
  incidentKinds,
  incidents,
  incidentStaff,
  conversations,
  conversationMembers,
  messages,
  customerRates,
  customers,
  facilities,
  facilitySessions,
  placeAssignments,
  visitExpenses,
  holidays,
  companyEvents,
  hourTargets,
  invoiceLines,
  invoices,
  onCallShifts,
  payExportLines,
  payPeriods,
  planSigners,
  planTemplates,
  plans,
  privateInvoiceEmails,
  privateInvoiceLines,
  privateInvoicePayments,
  privateInvoices,
  referralEvents,
  referralFiles,
  referrals,
  regionalCenters,
  serviceEligibility,
  staff,
  userPinnedClients,
  userPreferences,
  vendorServiceRates,
  vendorServices,
  visitBehaviors,
  serviceLogTemplates,
  visits,
  type Tx,
} from "@tendline/db";

export type Fixture = (tx: Tx, overrideTenantId?: string) => Promise<string>;

const withTenantId = (id?: string) => (id ? { tenantId: id } : {});

/** An issued private-pay invoice: only these take payments and emails. */
async function issuedInvoice(tx: Tx, tenantId?: string): Promise<string> {
  const id = await fixtures.private_invoices!(tx, tenantId);
  await tx
    .update(privateInvoices)
    .set({ status: "issued", number: 1 + Math.floor(Math.random() * 1_000_000_000), issuedOn: "2026-01-10", dueOn: "2026-02-09", issuedAt: new Date() })
    .where(eq(privateInvoices.id, id));
  return id;
}

export const fixtures: Record<string, Fixture> = {
  regional_centers: async (tx, tenantId) => {
    const [r] = await tx
      .insert(regionalCenters)
      .values({ name: `RC ${crypto.randomUUID()}`, ...withTenantId(tenantId) })
      .returning({ id: regionalCenters.id });
    return r!.id;
  },
  vendor_services: async (tx, tenantId) => {
    const center = await fixtures.regional_centers!(tx, tenantId);
    const [r] = await tx
      .insert(vendorServices)
      .values({ regionalCenterId: center, name: "Fixture service", vendorNumber: "PX0001", serviceCode: "620", unit: "hour", ...withTenantId(tenantId) })
      .returning({ id: vendorServices.id });
    return r!.id;
  },
  vendor_service_rates: async (tx, tenantId) => {
    const service = await fixtures.vendor_services!(tx, tenantId);
    const [r] = await tx
      .insert(vendorServiceRates)
      .values({ vendorServiceId: service, rateCents: 9620, effectiveFrom: "2026-01-01", ...withTenantId(tenantId) })
      .returning({ id: vendorServiceRates.id });
    return r!.id;
  },
  staff: async (tx, tenantId) => {
    const [r] = await tx
      .insert(staff)
      .values({ name: "Fixture BCBA", email: `${crypto.randomUUID()}@example.test`, roles: ["bcba"], title: "BCBA", ...withTenantId(tenantId) })
      .returning({ id: staff.id });
    return r!.id;
  },
  credential_types: async (tx, tenantId) => {
    const [r] = await tx
      .insert(credentialTypes)
      .values({ name: `Fixture credential ${crypto.randomUUID()}`, requiredFor: ["consultant"], ...withTenantId(tenantId) })
      .returning({ id: credentialTypes.id });
    return r!.id;
  },
  credentials: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const type = await fixtures.credential_types!(tx, tenantId);
    const [r] = await tx
      .insert(credentials)
      .values({ staffId: person, credentialTypeId: type, issuedOn: "2026-01-01", expiresOn: "2027-01-01", ...withTenantId(tenantId) })
      .returning({ id: credentials.id });
    return r!.id;
  },
  profile_photos: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const id = randomUUID();
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(profilePhotos)
      .values({ id, staffId: person, blobKey: `tenants/${owner}/photos/${id}`, contentType: "image/webp", sizeBytes: 10, sha256: "0".repeat(64), ...withTenantId(tenantId) })
      .returning({ id: profilePhotos.id });
    return r!.id;
  },
  staff_documents: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const id = randomUUID();
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(staffDocuments)
      .values({ id, staffId: person, kind: "id", title: "Fixture ID", fileName: "id.pdf", contentType: "application/pdf", sizeBytes: 10, sha256: "0".repeat(64), blobKey: `tenants/${owner}/staff/${person}/documents/${id}`, ...withTenantId(tenantId) })
      .returning({ id: staffDocuments.id });
    return r!.id;
  },
  checklist_steps: async (tx, tenantId) => {
    const [r] = await tx
      .insert(checklistSteps)
      .values({ list: "onboarding", title: "Fixture step", who: "office", position: 0, ...withTenantId(tenantId) })
      .returning({ id: checklistSteps.id });
    return r!.id;
  },
  staff_checklist_items: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const step = await fixtures.checklist_steps!(tx, tenantId);
    const [r] = await tx
      .insert(staffChecklistItems)
      .values({ staffId: person, stepId: step, list: "onboarding", title: "Fixture step", who: "office", position: 0, ...withTenantId(tenantId) })
      .returning({ id: staffChecklistItems.id });
    return r!.id;
  },
  clients: async (tx, tenantId) => {
    const center = await fixtures.regional_centers!(tx, tenantId);
    const [r] = await tx
      .insert(clients)
      .values({ firstName: "Fixture", lastName: "Client", dob: "2015-01-01", regionalCenterId: center, services: ["fbs"], ...withTenantId(tenantId) })
      .returning({ id: clients.id });
    return r!.id;
  },
  authorizations: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const service = await fixtures.vendor_services!(tx, tenantId);
    const [r] = await tx
      .insert(authorizations)
      .values({ clientId: client, vendorServiceId: service, number: "10000001", startDate: "2026-01-01", endDate: "2026-06-30", unitsAuthorized: 40, unitsApproved: 40, ...withTenantId(tenantId) })
      .returning({ id: authorizations.id });
    return r!.id;
  },
  renewal_requests: async (tx, tenantId) => {
    const auth = await fixtures.authorizations!(tx, tenantId);
    const [{ clientId }] = (await tx.select({ clientId: authorizations.clientId }).from(authorizations).where(eq(authorizations.id, auth))) as [{ clientId: string }];
    const [r] = await tx
      .insert(renewalRequests)
      .values({ authorizationId: auth, clientId, units: 40, startDate: "2026-07-01", endDate: "2026-12-31", reason: "Fixture reason", ...withTenantId(tenantId) })
      .returning({ id: renewalRequests.id });
    return r!.id;
  },
  cards: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(26)), (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[b % 32]).join("");
    const [r] = await tx
      .insert(cards)
      .values({ clientId: client, token, shortCode: `FX-${token.slice(0, 4)}`, ...withTenantId(tenantId) })
      .returning({ id: cards.id });
    return r!.id;
  },
  visits: async (tx, tenantId) => {
    const authorization = await fixtures.authorizations!(tx, tenantId);
    const [auth] = await tx.select({ clientId: authorizations.clientId }).from(authorizations).where(eq(authorizations.id, authorization));
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(visits)
      .values({
        clientId: auth!.clientId,
        staffId: person,
        authorizationId: authorization,
        scheduledStart: new Date("2026-02-02T17:00:00Z"),
        scheduledEnd: new Date("2026-02-02T18:00:00Z"),
        ...withTenantId(tenantId),
      })
      .returning({ id: visits.id });
    return r!.id;
  },
  approvals: async (tx, tenantId) => {
    const visit = await fixtures.visits!(tx, tenantId);
    const [r] = await tx
      .insert(approvals)
      .values({ visitId: visit, decision: "sent_back", comment: "Add the behavior counts", ...withTenantId(tenantId) })
      .returning({ id: approvals.id });
    return r!.id;
  },
  plan_templates: async (tx, tenantId) => {
    // One template per type and agency, so reuse the agency's own when it has one.
    const [had] = await tx.select({ id: planTemplates.id }).from(planTemplates).where(eq(planTemplates.type, "crisis"));
    if (had && !tenantId) return had.id;
    const [r] = await tx
      .insert(planTemplates)
      .values({ type: "crisis", name: "Fixture crisis plan", sections: [{ key: "triggers", title: "Triggers", kind: "list" }], signerRoles: ["bcba"], ...withTenantId(tenantId) })
      .onConflictDoUpdate({ target: [planTemplates.tenantId, planTemplates.type], set: { name: "Fixture crisis plan" } })
      .returning({ id: planTemplates.id });
    return r!.id;
  },
  plans: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const template = await fixtures.plan_templates!(tx, tenantId);
    const [r] = await tx
      .insert(plans)
      .values({ clientId: client, templateId: template, type: "crisis", title: "Fixture crisis plan", version: 1, sections: [], ...withTenantId(tenantId) })
      .returning({ id: plans.id });
    return r!.id;
  },
  plan_signers: async (tx, tenantId) => {
    const plan = await fixtures.plans!(tx, tenantId);
    const [r] = await tx
      .insert(planSigners)
      .values({ planId: plan, position: 1, role: "guardian", name: "Fixture guardian", ...withTenantId(tenantId) })
      .returning({ id: planSigners.id });
    return r!.id;
  },
  facility_shifts: async (tx, tenantId) => {
    const facility = await fixtures.facilities!(tx, tenantId);
    const contact = await fixtures.client_contacts!(tx, tenantId);
    const [r] = await tx
      .insert(facilityShifts)
      .values({ facilityId: facility, contactId: contact, startsAt: new Date(Date.UTC(2100, 0, 1, 8)), endsAt: new Date(Date.UTC(2100, 0, 1, 16)), createdByContact: contact, ...withTenantId(tenantId) })
      .returning({ id: facilityShifts.id });
    return r!.id;
  },
  visit_series: async (tx, tenantId) => {
    const authorization = await fixtures.authorizations!(tx, tenantId);
    const [a] = await tx.select({ clientId: authorizations.clientId }).from(authorizations).where(eq(authorizations.id, authorization));
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(visitSeries)
      .values({ clientId: a!.clientId, authorizationId: authorization, staffId: person, weekdays: [1, 3], everyWeeks: 1, firstDay: "2100-01-04", visitCount: 4, startTime: "09:00", endTime: "10:00", ...withTenantId(tenantId) })
      .returning({ id: visitSeries.id });
    return r!.id;
  },
  visit_groups: async (tx, tenantId) => {
    const facility = await fixtures.facilities!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(visitGroups).values({ staffId: person, facilityId: facility, ...withTenantId(tenantId) }).returning({ id: visitGroups.id });
    return r!.id;
  },
  staff_availability: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(staffAvailability).values({ staffId: person, weekday: 1, starts: "09:00", ends: "17:00", ...withTenantId(tenantId) }).returning({ id: staffAvailability.id });
    return r!.id;
  },
  client_availability: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx.insert(clientAvailability).values({ clientId: client, kind: "suits", weekday: 2, starts: "14:00", ends: "18:00", ...withTenantId(tenantId) }).returning({ id: clientAvailability.id });
    return r!.id;
  },
  facility_hours: async (tx, tenantId) => {
    const facility = await fixtures.facilities!(tx, tenantId);
    const [r] = await tx.insert(facilityHours).values({ facilityId: facility, weekday: 1, starts: "08:00", ends: "15:00", ...withTenantId(tenantId) }).returning({ id: facilityHours.id });
    return r!.id;
  },
  time_kinds: async (tx, tenantId) => {
    const [r] = await tx.insert(timeKinds).values({ name: "Fixture kind", earningCode: "FIX", ...withTenantId(tenantId) }).returning({ id: timeKinds.id });
    return r!.id;
  },
  time_entries: async (tx, tenantId) => {
    const kind = await fixtures.time_kinds!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(timeEntries)
      .values({ staffId: person, kindId: kind, startsAt: new Date("2026-01-05T17:00:00Z"), endsAt: new Date("2026-01-05T18:00:00Z"), ...withTenantId(tenantId) })
      .returning({ id: timeEntries.id });
    return r!.id;
  },
  time_off_kinds: async (tx, tenantId) => {
    const [r] = await tx.insert(timeOffKinds).values({ name: "Fixture leave", paid: true, earningCode: "FIX", ...withTenantId(tenantId) }).returning({ id: timeOffKinds.id });
    return r!.id;
  },
  time_off: async (tx, tenantId) => {
    const kind = await fixtures.time_off_kinds!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(timeOff)
      .values({ staffId: person, kindId: kind, firstDay: "2026-01-05", lastDay: "2026-01-06", status: "approved", decidedBy: person, decidedAt: new Date("2026-01-02T17:00:00Z"), ...withTenantId(tenantId) })
      .returning({ id: timeOff.id });
    return r!.id;
  },
  time_off_paid: async (tx, tenantId) => {
    const request = await fixtures.time_off!(tx, tenantId);
    const period = await fixtures.pay_periods!(tx, tenantId);
    const [r] = await tx.insert(timeOffPaid).values({ timeOffId: request, day: "2026-01-05", payPeriodId: period, hours: 8, ...withTenantId(tenantId) }).returning({ id: timeOffPaid.id });
    return r!.id;
  },
  phone_calls: async (tx, tenantId) => {
    const [r] = await tx.insert(phoneCalls).values({ providerCallId: `iso-${crypto.randomUUID()}`, fromNumber: "+15550100123", ...withTenantId(tenantId) }).returning({ id: phoneCalls.id });
    return r!.id;
  },
  payroll_pushes: async (tx, tenantId) => {
    const period = await fixtures.pay_periods!(tx, tenantId);
    const [r] = await tx.insert(payrollPushes).values({ payPeriodId: period, provider: "Test payroll", reference: "TEST-1", lines: 0, ...withTenantId(tenantId) }).returning({ id: payrollPushes.id });
    return r!.id;
  },
  texts_sent: async (tx, tenantId) => {
    const [r] = await tx.insert(textsSent).values({ kind: "sign_in_code", ...withTenantId(tenantId) }).returning({ id: textsSent.id });
    return r!.id;
  },
  storage_snapshots: async (tx, tenantId) => {
    // A month far in the future at random, so rows made for one tenant never share a month.
    const at = new Date(Date.UTC(2100 + Math.floor(Math.random() * 5000), Math.floor(Math.random() * 12), 1));
    const [r] = await tx
      .insert(storageSnapshots)
      .values({ month: at.toISOString().slice(0, 10), bytes: 1024, ...withTenantId(tenantId) })
      .returning({ id: storageSnapshots.id });
    return r!.id;
  },
  on_call_shifts: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    // An hour, far in the future at a random hour, so shifts made for one tenant never overlap.
    const start = new Date(Date.UTC(2100, 0, 1) + Math.floor(Math.random() * 1_000_000) * 3_600_000);
    const [r] = await tx
      .insert(onCallShifts)
      .values({ staffId: person, startsAt: start, endsAt: new Date(start.getTime() + 3_600_000), ...withTenantId(tenantId) })
      .returning({ id: onCallShifts.id });
    return r!.id;
  },
  crisis_calls: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(crisisCalls)
      .values({ clientId: client, takenBy: person, receivedAt: new Date(), caller: "Fixture caller", situation: "Fixture situation", outcome: "calmed", ...withTenantId(tenantId) })
      .returning({ id: crisisCalls.id });
    return r!.id;
  },
  office_questions: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(officeQuestions).values({ askedBy: person, question: "Fixture question", ...withTenantId(tenantId) }).returning({ id: officeQuestions.id });
    return r!.id;
  },
  incident_kinds: async (tx, tenantId) => {
    const [r] = await tx.insert(incidentKinds).values({ nameEn: `Fixture ${randomUUID().slice(0, 8)}`, ...withTenantId(tenantId) }).returning({ id: incidentKinds.id });
    return r!.id;
  },
  incidents: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const kind = await fixtures.incident_kinds!(tx, tenantId);
    const [r] = await tx
      .insert(incidents)
      .values({ occurredAt: new Date("2020-01-01T10:00:00Z"), place: "Fixture place", kindId: kind, whatHappened: "Fixture incident", reportedBy: person, ...withTenantId(tenantId) })
      .returning({ id: incidents.id });
    return r!.id;
  },
  special_reports: async (tx, tenantId) => {
    const incident = await fixtures.incidents!(tx, tenantId);
    const [r] = await tx.insert(specialReports).values({ incidentId: incident, learnedAt: new Date("2020-01-01T10:00:00Z"), ...withTenantId(tenantId) }).returning({ id: specialReports.id });
    return r!.id;
  },
  special_report_entries: async (tx, tenantId) => {
    const report = await fixtures.special_reports!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(specialReportEntries)
      .values({ reportId: report, kind: "agency", agency: "police", at: new Date("2020-01-01T11:00:00Z"), by: person, ...withTenantId(tenantId) })
      .returning({ id: specialReportEntries.id });
    return r!.id;
  },
  incident_staff: async (tx, tenantId) => {
    const incident = await fixtures.incidents!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(incidentStaff).values({ incidentId: incident, staffId: person, ...withTenantId(tenantId) }).returning({ id: incidentStaff.id });
    return r!.id;
  },
  calendar_connections: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(calendarConnections)
      .values({ staffId: person, provider: "test", account: "Test calendar", tokenRef: `test-${randomUUID()}`, app: "staff", ...withTenantId(tenantId) })
      .returning({ id: calendarConnections.id });
    return r!.id;
  },
  calendar_event_links: async (tx, tenantId) => {
    const connection = await fixtures.calendar_connections!(tx, tenantId);
    const [conn] = await tx.select({ staffId: calendarConnections.staffId }).from(calendarConnections).where(eq(calendarConnections.id, connection));
    const [r] = await tx
      .insert(calendarEventLinks)
      .values({ connectionId: connection, staffId: conn!.staffId, sourceKind: "visit", sourceId: randomUUID(), eventId: "test-event-1", fingerprint: "0".repeat(64), endsAt: new Date(), ...withTenantId(tenantId) })
      .returning({ id: calendarEventLinks.id });
    return r!.id;
  },
  conversations: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(conversations).values({ kind: "group", name: "Fixture group", createdBy: person, ...withTenantId(tenantId) }).returning({ id: conversations.id });
    return r!.id;
  },
  conversation_members: async (tx, tenantId) => {
    const conversation = await fixtures.conversations!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(conversationMembers).values({ conversationId: conversation, staffId: person, ...withTenantId(tenantId) }).returning({ id: conversationMembers.id });
    return r!.id;
  },
  messages: async (tx, tenantId) => {
    const conversation = await fixtures.conversations!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(messages).values({ conversationId: conversation, senderId: person, body: "Fixture message", ...withTenantId(tenantId) }).returning({ id: messages.id });
    return r!.id;
  },
  tasks: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(tasks)
      .values({ title: "Fixture task", dueOn: "2100-01-01", assigneeId: person, ...withTenantId(tenantId) })
      .returning({ id: tasks.id });
    return r!.id;
  },
  holidays: async (tx, tenantId) => {
    // A random day far ahead, so days made for one tenant never repeat.
    const day = new Date(Date.UTC(2100, 0, 1) + Math.floor(Math.random() * 100_000) * 86_400_000).toISOString().slice(0, 10);
    const [r] = await tx.insert(holidays).values({ day, name: "Fixture holiday", ...withTenantId(tenantId) }).returning({ id: holidays.id });
    return r!.id;
  },
  company_events: async (tx, tenantId) => {
    const [r] = await tx.insert(companyEvents).values({ title: "Fixture event", day: "2100-01-01", ...withTenantId(tenantId) }).returning({ id: companyEvents.id });
    return r!.id;
  },
  service_eligibility: async (tx, tenantId) => {
    // One row per service: a second call for the same tenant gets the same row back.
    const [r] = await tx
      .insert(serviceEligibility)
      .values({ service: "training", minAge: 18, ...withTenantId(tenantId) })
      .onConflictDoUpdate({ target: [serviceEligibility.tenantId, serviceEligibility.service], set: { minAge: 18 } })
      .returning({ id: serviceEligibility.id });
    return r!.id;
  },
  referrals: async (tx, tenantId) => {
    const center = await fixtures.regional_centers!(tx, tenantId);
    const now = Date.now();
    const [r] = await tx
      .insert(referrals)
      .values({
        receivedAt: new Date(now),
        respondBy: new Date(now + 86_400_000),
        source: "email",
        regionalCenterId: center,
        coordinatorName: "Fixture coordinator",
        firstName: "Fixture",
        lastName: "Person",
        dob: "2012-01-01",
        service: "crisis",
        reason: "Fixture reason",
        ...withTenantId(tenantId),
      })
      .returning({ id: referrals.id });
    return r!.id;
  },
  referral_events: async (tx, tenantId) => {
    const referral = await fixtures.referrals!(tx, tenantId);
    const [r] = await tx.insert(referralEvents).values({ referralId: referral, status: "new", ...withTenantId(tenantId) }).returning({ id: referralEvents.id });
    return r!.id;
  },
  invoices: async (tx, tenantId) => {
    const center = await fixtures.regional_centers!(tx, tenantId);
    const [r] = await tx
      .insert(invoices)
      .values({ regionalCenterId: center, month: "2026-01-01", lines: 1, units: 4, amountCents: 11_160, enteredOn: "2026-02-05", ...withTenantId(tenantId) })
      .returning({ id: invoices.id });
    return r!.id;
  },
  invoice_lines: async (tx, tenantId) => {
    const invoice = await fixtures.invoices!(tx, tenantId);
    const authorization = await fixtures.authorizations!(tx, tenantId);
    const [auth] = await tx.select({ clientId: authorizations.clientId }).from(authorizations).where(eq(authorizations.id, authorization));
    const [r] = await tx
      .insert(invoiceLines)
      .values({ invoiceId: invoice, clientId: auth!.clientId, authorizationId: authorization, days: [{ day: "2026-01-05", units: 4 }], units: 4, rateCents: 2790, amountCents: 11_160, ...withTenantId(tenantId) })
      .returning({ id: invoiceLines.id });
    return r!.id;
  },
  hour_targets: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(hourTargets)
      .values({ staffId: person, startsOn: "2026-01-01", hours: 120, ...withTenantId(tenantId) })
      .returning({ id: hourTargets.id });
    return r!.id;
  },
  agency_settings: async (tx, tenantId) => {
    const [r] = await tx
      .insert(agencySettings)
      .values({ holidaysLowerTargets: false, ...withTenantId(tenantId) })
      .returning({ id: agencySettings.id });
    return r!.id;
  },
  note_templates: async (tx, tenantId) => {
    const [r] = await tx
      .insert(noteTemplates)
      .values({ service: "fbs", version: 99, name: "Fixture note", fields: [], ...withTenantId(tenantId) })
      .returning({ id: noteTemplates.id });
    return r!.id;
  },
  // D-176: column names and codes only, never a cell.
  import_matches: async (tx, tenantId) => {
    const [r] = await tx
      .insert(importMatches)
      .values({ kind: "clients", matches: { "First Name": "first_name", Notes: null }, ...withTenantId(tenantId) })
      .returning({ id: importMatches.id });
    return r!.id;
  },
  service_log_templates: async (tx, tenantId) => {
    const [r] = await tx
      .insert(serviceLogTemplates)
      .values({ service: "fbs", version: 99, fields: [], ...withTenantId(tenantId) })
      .returning({ id: serviceLogTemplates.id });
    return r!.id;
  },
  individual_notes: async (tx, tenantId) => {
    const visit = await fixtures.visits!(tx, tenantId);
    const [template] = await tx
      .insert(noteTemplates)
      .values({ service: "fbs", version: 1000 + Math.floor(Math.random() * 1e6), name: "Fixture note", fields: [], ...withTenantId(tenantId) })
      .returning({ id: noteTemplates.id });
    const [v] = await tx.select({ clientId: visits.clientId }).from(visits).where(eq(visits.id, visit));
    const [r] = await tx
      .insert(individualNotes)
      .values({ clientId: v!.clientId, visitId: visit, templateId: template!.id, answers: { narrative: "Calm all session." }, ...withTenantId(tenantId) })
      .returning({ id: individualNotes.id });
    return r!.id;
  },
  // D-128: an addendum goes only on a submitted note.
  note_addenda: async (tx, tenantId) => {
    const note = await fixtures.individual_notes!(tx, tenantId);
    await tx.update(individualNotes).set({ submittedAt: new Date() }).where(eq(individualNotes.id, note));
    const [author] = await tx.select({ id: staff.id }).from(staff).limit(1);
    const [r] = await tx
      .insert(noteAddenda)
      .values({ noteId: note, body: "Mom called after the visit: calm all evening.", createdBy: author!.id, ...withTenantId(tenantId) })
      .returning({ id: noteAddenda.id });
    return r!.id;
  },
  trips: async (tx, tenantId) => {
    const visit = await fixtures.visits!(tx, tenantId);
    const [r] = await tx
      .insert(trips)
      .values({ visitId: visit, fromKind: "home", roadMiles: 4.2, calculatedMiles: 4.2, claimedMiles: 4.2, rateMills: 700, ...withTenantId(tenantId) })
      .returning({ id: trips.id });
    return r!.id;
  },
  mileage_rates: async (tx, tenantId) => {
    const [r] = await tx
      .insert(mileageRates)
      .values({ rateMills: 700, effectiveFrom: "2099-01-01", ...withTenantId(tenantId) })
      .returning({ id: mileageRates.id });
    return r!.id;
  },
  client_team: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(clientTeam).values({ clientId: client, staffId: person, role: "consultant", ...withTenantId(tenantId) }).returning({ id: clientTeam.id });
    return r!.id;
  },
  client_contacts: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx
      .insert(clientContacts)
      .values({ clientId: client, name: "Fixture Guardian", relationship: "guardian", phone: "(559) 555-0100", ...withTenantId(tenantId) })
      .returning({ id: clientContacts.id });
    return r!.id;
  },
  documents: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const id = randomUUID();
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(documents)
      .values({
        id,
        clientId: client,
        kind: "consent",
        title: "Fixture consent",
        fileName: "consent.pdf",
        contentType: "application/pdf",
        sizeBytes: 10,
        sha256: "0".repeat(64),
        blobKey: `tenants/${owner}/clients/${client}/documents/${id}`,
        ...withTenantId(tenantId),
      })
      .returning({ id: documents.id });
    return r!.id;
  },
  referral_files: async (tx, tenantId) => {
    const referral = await fixtures.referrals!(tx, tenantId);
    const id = randomUUID();
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(referralFiles)
      .values({
        id,
        referralId: referral,
        fileName: "pos.pdf",
        contentType: "application/pdf",
        sizeBytes: 10,
        sha256: "0".repeat(64),
        blobKey: `tenants/${owner}/referrals/${referral}/files/${id}`,
        ...withTenantId(tenantId),
      })
      .returning({ id: referralFiles.id });
    return r!.id;
  },
  visit_behaviors: async (tx, tenantId) => {
    const visit = await fixtures.visits!(tx, tenantId);
    const [r] = await tx
      .insert(visitBehaviors)
      .values({ visitId: visit, behavior: "Elopement", count: 2, ...withTenantId(tenantId) })
      .returning({ id: visitBehaviors.id });
    return r!.id;
  },
  pay_periods: async (tx, tenantId) => {
    // One random day far ahead, so periods made for one tenant never overlap.
    const day = new Date(Date.UTC(2100, 0, 1) + Math.floor(Math.random() * 1_000_000) * 86_400_000).toISOString().slice(0, 10);
    const [r] = await tx.insert(payPeriods).values({ startsOn: day, endsOn: day, ...withTenantId(tenantId) }).returning({ id: payPeriods.id });
    return r!.id;
  },
  pay_export_lines: async (tx, tenantId) => {
    const period = await fixtures.pay_periods!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(payExportLines)
      .values({ payPeriodId: period, staffId: person, day: "2100-01-01", payCode: "REG", visits: 1, hours: 1, ...withTenantId(tenantId) })
      .returning({ id: payExportLines.id });
    return r!.id;
  },
  customers: async (tx, tenantId) => {
    const [r] = await tx
      .insert(customers)
      .values({ name: `Fixture customer ${crypto.randomUUID()}`, ...withTenantId(tenantId) })
      .returning({ id: customers.id });
    return r!.id;
  },
  facilities: async (tx, tenantId) => {
    const [r] = await tx
      .insert(facilities)
      .values({ name: `Fixture facility ${crypto.randomUUID()}`, type: "group_home", addressLine: "100 Fixture Way", city: "Fresno", zip: "93701", ...withTenantId(tenantId) })
      .returning({ id: facilities.id });
    return r!.id;
  },
  place_assignments: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const facility = await fixtures.facilities!(tx, tenantId);
    const [r] = await tx.insert(placeAssignments).values({ staffId: person, facilityId: facility, ...withTenantId(tenantId) }).returning({ id: placeAssignments.id });
    return r!.id;
  },
  visit_expenses: async (tx, tenantId) => {
    const visit = await fixtures.visits!(tx, tenantId);
    const [r] = await tx.insert(visitExpenses).values({ visitId: visit, category: "parking", amountCents: 500, ...withTenantId(tenantId) }).returning({ id: visitExpenses.id });
    return r!.id;
  },
  facility_sessions: async (tx, tenantId) => {
    const facility = await fixtures.facilities!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(facilitySessions)
      .values({ facilityId: facility, staffId: person, service: "training", scheduledStart: new Date("2026-01-05T17:00:00Z"), scheduledEnd: new Date("2026-01-05T18:00:00Z"), ...withTenantId(tenantId) })
      .returning({ id: facilitySessions.id });
    return r!.id;
  },
  customer_rates: async (tx, tenantId) => {
    const customer = await fixtures.customers!(tx, tenantId);
    const [r] = await tx
      .insert(customerRates)
      .values({ customerId: customer, service: "consulting", unit: "hour", rateCents: 15_000, effectiveFrom: "2026-01-01", ...withTenantId(tenantId) })
      .returning({ id: customerRates.id });
    return r!.id;
  },
  private_invoices: async (tx, tenantId) => {
    const customer = await fixtures.customers!(tx, tenantId);
    const [r] = await tx.insert(privateInvoices).values({ customerId: customer, ...withTenantId(tenantId) }).returning({ id: privateInvoices.id });
    return r!.id;
  },
  private_invoice_lines: async (tx, tenantId) => {
    const invoice = await fixtures.private_invoices!(tx, tenantId);
    const [r] = await tx
      .insert(privateInvoiceLines)
      .values({ invoiceId: invoice, day: "2026-01-05", service: "consulting", unit: "hour", description: "Fixture consulting", quantity: 1.5, rateCents: 15_000, amountCents: 22_500, ...withTenantId(tenantId) })
      .returning({ id: privateInvoiceLines.id });
    return r!.id;
  },
  private_invoice_payments: async (tx, tenantId) => {
    const invoice = await issuedInvoice(tx, tenantId);
    const [r] = await tx.insert(privateInvoicePayments).values({ invoiceId: invoice, amountCents: 10_000, paidOn: "2026-01-20", ...withTenantId(tenantId) }).returning({ id: privateInvoicePayments.id });
    return r!.id;
  },
  private_invoice_emails: async (tx, tenantId) => {
    const invoice = await issuedInvoice(tx, tenantId);
    const [r] = await tx.insert(privateInvoiceEmails).values({ invoiceId: invoice, kind: "invoice", sentTo: "fixture@example.test", ...withTenantId(tenantId) }).returning({ id: privateInvoiceEmails.id });
    return r!.id;
  },
  user_preferences: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(userPreferences).values({ staffId: person, sidebarCollapsed: true, ...withTenantId(tenantId) }).returning({ id: userPreferences.id });
    return r!.id;
  },
  notifications: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(notifications)
      .values({ staffId: person, kind: "visit_sent_back", entityId: randomUUID(), dedupeKey: `fixture:${randomUUID()}`, ...withTenantId(tenantId) })
      .returning({ id: notifications.id });
    return r!.id;
  },
  user_pinned_clients: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx.insert(userPinnedClients).values({ staffId: person, clientId: client, ...withTenantId(tenantId) }).returning({ id: userPinnedClients.id });
    return r!.id;
  },
  courses: async (tx, tenantId) => {
    const [r] = await tx
      .insert(courses)
      .values({ key: `fixture-${randomUUID().slice(0, 8)}`, title: { en: "Fixture course" }, ...withTenantId(tenantId) })
      .returning({ id: courses.id });
    return r!.id;
  },
  course_drafts: async (tx, tenantId) => {
    const course = await fixtures.courses!(tx, tenantId);
    const [r] = await tx.insert(courseDrafts).values({ courseId: course, doc: { title: { en: "Fixture course" }, summary: {}, lessons: [] }, ...withTenantId(tenantId) }).returning({ id: courseDrafts.id });
    return r!.id;
  },
  course_files: async (tx, tenantId) => {
    const course = await fixtures.courses!(tx, tenantId);
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(courseFiles)
      .values({ courseId: course, kind: "document", state: "ready", contentType: "application/pdf", sizeBytes: 10, blobKey: `tenants/${owner}/courses/${course}/files/${randomUUID()}`, ...withTenantId(tenantId) })
      .returning({ id: courseFiles.id });
    return r!.id;
  },
  course_lessons: async (tx, tenantId) => {
    const course = await fixtures.courses!(tx, tenantId);
    const id = randomUUID();
    const owner = tenantId ?? (await tx.execute<{ t: string }>(sql`select app.current_tenant_id() as t`))[0]!.t;
    const [r] = await tx
      .insert(courseLessons)
      .values({
        id,
        courseId: course,
        key: "fixture-lesson",
        position: 1,
        kind: "document",
        title: { en: "Fixture lesson" },
        fileKey: `tenants/${owner}/courses/${course}/lessons/${id}`,
        contentType: "application/pdf",
        sizeBytes: 10,
        ...withTenantId(tenantId),
      })
      .returning({ id: courseLessons.id });
    return r!.id;
  },
  course_enrollments: async (tx, tenantId) => {
    const course = await fixtures.courses!(tx, tenantId);
    const contact = await fixtures.client_contacts!(tx, tenantId);
    const [k] = await tx.select({ clientId: clientContacts.clientId }).from(clientContacts).where(eq(clientContacts.id, contact));
    const [r] = await tx
      .insert(courseEnrollments)
      .values({ courseId: course, contactId: contact, clientId: k!.clientId, ...withTenantId(tenantId) })
      .returning({ id: courseEnrollments.id });
    return r!.id;
  },
  lesson_completions: async (tx, tenantId) => {
    const enrollment = await fixtures.course_enrollments!(tx, tenantId);
    const lesson = await fixtures.course_lessons!(tx, tenantId);
    const [r] = await tx
      .insert(lessonCompletions)
      .values({ enrollmentId: enrollment, lessonId: lesson, ...withTenantId(tenantId) })
      .returning({ id: lessonCompletions.id });
    return r!.id;
  },
  content_items: async (tx, tenantId) => {
    const [r] = await tx.insert(contentItems).values({ kind: "article", audience: ["consultant"], ...withTenantId(tenantId) }).returning({ id: contentItems.id });
    return r!.id;
  },
  content_versions: async (tx, tenantId) => {
    const item = await fixtures.content_items!(tx, tenantId);
    const [r] = await tx
      .insert(contentVersions)
      .values({ itemId: item, version: 1, titleEn: "Fixture article", bodyEn: [{ kind: "text", text: "Made up." }], ...withTenantId(tenantId) })
      .returning({ id: contentVersions.id });
    return r!.id;
  },
  content_reads: async (tx, tenantId) => {
    const item = await fixtures.content_items!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(contentReads).values({ itemId: item, staffId: person, readVersion: 1, ...withTenantId(tenantId) }).returning({ id: contentReads.id });
    return r!.id;
  },
  content_contact_reads: async (tx, tenantId) => {
    const item = await fixtures.content_items!(tx, tenantId);
    const contact = await fixtures.client_contacts!(tx, tenantId);
    const [k] = await tx.select({ clientId: clientContacts.clientId }).from(clientContacts).where(eq(clientContacts.id, contact));
    const [r] = await tx
      .insert(contentContactReads)
      .values({ itemId: item, contactId: contact, clientId: k!.clientId, confirmedVersion: 1, ...withTenantId(tenantId) })
      .returning({ id: contentContactReads.id });
    return r!.id;
  },
  plan_change_requests: async (tx, tenantId) => {
    const signer = await fixtures.plan_signers!(tx, tenantId);
    const [sg] = await tx.select({ planId: planSigners.planId }).from(planSigners).where(eq(planSigners.id, signer));
    const contact = await fixtures.client_contacts!(tx, tenantId);
    const [k] = await tx.select({ clientId: clientContacts.clientId }).from(clientContacts).where(eq(clientContacts.id, contact));
    const [r] = await tx
      .insert(planChangeRequests)
      .values({ planId: sg!.planId, signerId: signer, contactId: contact, clientId: k!.clientId, note: "Fixture change", ...withTenantId(tenantId) })
      .returning({ id: planChangeRequests.id });
    return r!.id;
  },
  client_diagnoses: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx
      .insert(clientDiagnoses)
      .values({ clientId: client, name: "Fixture diagnosis", ...withTenantId(tenantId) })
      .returning({ id: clientDiagnoses.id });
    return r!.id;
  },
  client_places: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx
      .insert(clientPlaces)
      .values({ clientId: client, name: "Fixture park", lat: 36.33, lng: -119.29, ...withTenantId(tenantId) })
      .returning({ id: clientPlaces.id });
    return r!.id;
  },
  content_portal_notices: async (tx, tenantId) => {
    const item = await fixtures.content_items!(tx, tenantId);
    const [u] = await tx.execute<{ id: string }>(sql`insert into auth."user" (name, email) values ('Fixture portal', ${`${randomUUID()}@example.test`}) returning id`);
    const [r] = await tx
      .insert(contentPortalNotices)
      .values({ itemId: item, userId: u!.id, ...withTenantId(tenantId) })
      .returning({ id: contentPortalNotices.id });
    return r!.id;
  },
  content_media: async (tx, tenantId) => {
    const item = await fixtures.content_items!(tx, tenantId);
    const [r] = await tx
      .insert(contentMedia)
      .values({ itemId: item, kind: "file", name: "fixture.pdf", contentType: "application/pdf", sizeBytes: 1, sha256: "0".repeat(64), blobKey: `tenants/${tenantId}/content/${item}/media/fixture`, ...withTenantId(tenantId) })
      .returning({ id: contentMedia.id });
    return r!.id;
  },
  site_images: async (tx, tenantId) => {
    const [r] = await tx
      .insert(siteImages)
      .values({ slot: "icon", blobKey: `tenants/${tenantId}/site/fixture`, contentType: "image/png", sizeBytes: 1, sha256: "0", width: 256, height: 256, ...withTenantId(tenantId) })
      .returning({ id: siteImages.id });
    return r!.id;
  },
  website_team: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(websiteTeam)
      .values({ staffId: person, titleEn: "Consultant", titleEs: "Consultora", ...withTenantId(tenantId) })
      .returning({ id: websiteTeam.id });
    return r!.id;
  },
  website_blocks: async (tx, tenantId) => {
    const [r] = await tx
      .insert(websiteBlocks)
      .values({ kind: "team", position: 4, ...withTenantId(tenantId) })
      .returning({ id: websiteBlocks.id });
    return r!.id;
  },
  website_messages: async (tx, tenantId) => {
    const [r] = await tx
      .insert(websiteMessages)
      .values({ name: "Sam Rivera", email: "sam@example.test", topic: "general", body: "Do you have Saturday hours?", lang: "en", ...withTenantId(tenantId) })
      .returning({ id: websiteMessages.id });
    return r!.id;
  },
  website_testimonials: async (tx, tenantId) => {
    const [r] = await tx
      .insert(websiteTestimonials)
      .values({ quote: { en: "They came the same night.", es: "Vinieron esa misma noche." }, role: "family", ...withTenantId(tenantId) })
      .returning({ id: websiteTestimonials.id });
    return r!.id;
  },
  website_services: async (tx, tenantId) => {
    const [r] = await tx
      .insert(websiteServices)
      .values({ kind: "consulting", privatePay: true, ...withTenantId(tenantId) })
      .returning({ id: websiteServices.id });
    return r!.id;
  },
  job_openings: async (tx, tenantId) => {
    const text = { en: "Behavior consultant", es: "Consultor de conducta" };
    const [r] = await tx
      .insert(jobOpenings)
      .values({ title: text, area: text, description: text, schedule: "full_time", ...withTenantId(tenantId) })
      .returning({ id: jobOpenings.id });
    return r!.id;
  },
  report_schedules: async (tx, tenantId) => {
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(reportSchedules)
      .values({ staffId: person, report: "hours", every: "week", ...withTenantId(tenantId) })
      .returning({ id: reportSchedules.id });
    return r!.id;
  },
  report_deadlines: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const template = await fixtures.plan_templates!(tx, tenantId);
    const writer = await fixtures.staff!(tx, tenantId);
    const [r] = await tx
      .insert(reportDeadlines)
      .values({ clientId: client, templateId: template, writerId: writer, firstDue: "2026-06-01", everyMonths: 6, ...withTenantId(tenantId) })
      .returning({ id: reportDeadlines.id });
    return r!.id;
  },
  reports_due: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const template = await fixtures.plan_templates!(tx, tenantId);
    const writer = await fixtures.staff!(tx, tenantId);
    const [d] = await tx
      .insert(reportDeadlines)
      .values({ clientId: client, templateId: template, writerId: writer, firstDue: "2026-06-01", everyMonths: null, ...withTenantId(tenantId) })
      .returning({ id: reportDeadlines.id });
    const [r] = await tx
      .insert(reportsDue)
      .values({ deadlineId: d!.id, clientId: client, dueOn: "2026-06-01", ...withTenantId(tenantId) })
      .returning({ id: reportsDue.id });
    return r!.id;
  },
  goals: async (tx, tenantId) => {
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx
      .insert(goals)
      .values({ clientId: client, name: "Asks for a break", measure: "Signs or says break", method: "count", service: "fbs", target: 3, direction: "at_least", ...withTenantId(tenantId) })
      .returning({ id: goals.id });
    return r!.id;
  },
  goal_changes: async (tx, tenantId) => {
    const goal = await fixtures.goals!(tx, tenantId);
    const [r] = await tx.insert(goalChanges).values({ goalId: goal, kind: "added", target: 3, ...withTenantId(tenantId) }).returning({ id: goalChanges.id });
    return r!.id;
  },
  visit_goal_data: async (tx, tenantId) => {
    // The goal must be the visit's own client's.
    const visit = await fixtures.visits!(tx, tenantId);
    const [v] = await tx.select({ clientId: visits.clientId }).from(visits).where(eq(visits.id, visit));
    const [g] = await tx
      .insert(goals)
      .values({ clientId: v!.clientId, name: "Asks for a break", measure: "Signs or says break", method: "count", service: "fbs", target: 3, direction: "at_least", ...withTenantId(tenantId) })
      .returning({ id: goals.id });
    const [r] = await tx.insert(visitGoalData).values({ visitId: visit, goalId: g!.id, count: 2, ...withTenantId(tenantId) }).returning({ id: visitGoalData.id });
    return r!.id;
  },
  supervisions: async (tx, tenantId) => {
    const lead = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(supervisions).values({ supervisorId: lead, day: "2026-06-01", minutes: 30, kind: "individual", mode: "remote", ...withTenantId(tenantId) }).returning({ id: supervisions.id });
    return r!.id;
  },
  supervision_people: async (tx, tenantId) => {
    const supervision = await fixtures.supervisions!(tx, tenantId);
    const person = await fixtures.staff!(tx, tenantId);
    const [r] = await tx.insert(supervisionPeople).values({ supervisionId: supervision, staffId: person, ...withTenantId(tenantId) }).returning({ id: supervisionPeople.id });
    return r!.id;
  },
  supervision_notes: async (tx, tenantId) => {
    const supervision = await fixtures.supervisions!(tx, tenantId);
    const client = await fixtures.clients!(tx, tenantId);
    const [r] = await tx.insert(supervisionNotes).values({ supervisionId: supervision, clientId: client, notes: "Observed at home.", ...withTenantId(tenantId) }).returning({ id: supervisionNotes.id });
    return r!.id;
  },
  audit_events: async (tx, tenantId) => {
    const [r] = await tx
      .insert(auditEvents)
      .values({ actorType: "system", action: "create", entity: "fixture", ...withTenantId(tenantId) })
      .returning({ id: auditEvents.id });
    return r!.id;
  },
};
