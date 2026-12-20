import { redirect } from "next/navigation";
import { Alert, AlertContent, AlertDescription, AlertTitle, Card, CardBody, List, ListRow } from "@wizeworks/silicaui-react";
import { initials } from "@tendline/ui";
import { dial } from "@tendline/ui/call-for-help";
import { AlertTriangle, Phone } from "@tendline/ui/icons";
import { CallsCard } from "@/components/call-rows";
import { CardHead } from "@/components/card-head";
import type { Caller } from "@/components/crisis/picks";
import { getBranding } from "@/lib/api";
import { crisisSteps } from "@/lib/crisis-call";
import { fullName } from "@/lib/format";
import { addressText, contactRole, type CallRow } from "@/lib/individual";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { colleagues, crisisClient, onCallNow, phoneCall } from "../data";
import { CallScreen } from "./call-screen";

/** The last calls about the person, beside the call. */
const CALLS_SHOWN = 3;

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.crisis.callTitle };
}

/** CRISIS-02, CRISIS-03 (D-97): a crisis call about one individual, with their plan, who to ring and where they are. */
export default async function CrisisCallPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const screen = params.client ? await crisisClient(params.client) : null;
  if (!screen) redirect("/crisis");
  const [week, staff, me, line, branding, words] = await Promise.all([onCallNow(), colleagues(), signedIn(), phoneCall(params.call), getBranding(), getWords()]);
  const { t, f, terms } = words;
  const w = t.crisis;
  const { client, facility, bcba, home } = screen;
  const steps = crisisSteps(screen.plan);

  const callers: Caller[] = [
    ...screen.contacts.map((k) => {
      const role = k.detail || terms.contactRelationship[k.relationship];
      return { id: k.id, label: `${k.name}, ${role}`, role };
    }),
    ...(facility ? [{ id: "facility", label: w.staffAt(facility.name), role: w.staffThere }] : []),
  ];
  const calls: CallRow[] = [
    ...(line ? [{ key: "line", name: f.phone(line.from), who: w.callBack(w.thisNumber), phone: line.from }] : []),
    ...(bcba ? [{ key: "bcba", name: bcba.name, who: t.visit.calls.bcba, phone: bcba.phone }] : []),
    ...screen.contacts.map((k) => ({ key: k.id, name: k.name, who: w.callBack(contactRole(k, words)), phone: k.phone })),
    ...(facility ? [{ key: "desk", name: facility.name, who: w.callBack(t.visit.calls.desk), phone: facility.phone }] : []),
  ].filter((c) => c.phone);
  const office = branding?.supportPhone ?? null;
  const ring = bcba?.phone ? { phone: bcba.phone, label: w.callBcba } : office ? { phone: office, label: w.callOffice } : null;
  // At a partner and at home: the caller may be at either, so both are here.
  const places = [
    ...(facility ? [{ name: facility.name, address: addressText(facility) }] : []),
    ...(addressText(home) || !facility ? [{ name: w.home, address: addressText(home) }] : []),
  ];

  return (
    <CallScreen
      key={client.id}
      person={{ id: client.id, name: fullName(client), initials: initials(null, fullName(client)), uci: client.uci }}
      me={me.id}
      started={week.today}
      phoneCall={line}
      plan={steps.length ? { id: screen.plan!.id, steps } : null}
      callers={callers}
      goers={screen.goers}
      staff={staff}
      noPlan={
        <Alert color="warning" variant="soft">
          <AlertTriangle aria-hidden />
          <AlertContent className="gap-3">
            <div className="flex flex-col gap-1">
              <AlertTitle>{w.noPlanTitle}</AlertTitle>
              <AlertDescription>
                {w.noPlanText} {bcba && w.theirBcba(bcba.name)}
              </AlertDescription>
            </div>
            {ring && (
              <a href={dial(ring.phone)} className="btn btn-primary btn-lg self-start text-base max-md:w-full">
                <Phone aria-hidden />
                {ring.label}
              </a>
            )}
          </AlertContent>
        </Alert>
      }
      help={
        <>
          <CallsCard title={w.whoToCall} rows={calls} words={words} />
          <Card>
            <CardBody className="gap-2">
              <CardHead title={w.where} />
              {/* Plain words, never a link: a client's home address does not go to a map app. */}
              {places.map((p) => (
                <div key={p.name} className="flex flex-col">
                  <span className="font-semibold">{p.name}</span>
                  <span>{p.address || w.noAddress}</span>
                </div>
              ))}
              {places.some((p) => p.address) && <p className="text-sm text-secondary">{w.readOut}</p>}
            </CardBody>
          </Card>
        </>
      }
      before={
        screen.calls.length > 0 ? (
          <Card>
            <CardBody className="gap-1">
              <CardHead title={w.lastCalls} />
              <List>
                {screen.calls.slice(0, CALLS_SHOWN).map((k) => (
                  <ListRow key={k.id} className="flex-col items-start gap-0.5 px-0 py-3">
                    <span className="font-semibold">{f.label(f.dayTime(k.receivedAt, week.today.day))}</span>
                    <span className="text-sm">{terms.crisisOutcome[k.outcome]}</span>
                    <span className="line-clamp-3 text-sm text-secondary">{k.situation}</span>
                  </ListRow>
                ))}
              </List>
            </CardBody>
          </Card>
        ) : null
      }
    />
  );
}
