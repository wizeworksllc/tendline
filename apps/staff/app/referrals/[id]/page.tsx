import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Badge,
  Breadcrumb,
  Card,
  CardBody,
  Heading,
  MetadataItem,
  MetadataList,
} from "@wizeworks/silicaui-react";
import { REFERRAL_WARN_HOURS, type ReferralDetail } from "@tendline/contracts";
import { AlertTriangle, CircleCheck, CircleX, Clock, Contact, FileText, Mail, Phone, UserRound } from "@tendline/ui/icons";
import { MaskedUci } from "@/components/masked-uci";
import { fullName } from "@/lib/clients";
import { received } from "@/lib/crisis";
import { fileSize } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { dueText, left } from "@/lib/referrals";
import { rights, type Rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { listRegionalCenters } from "@/app/regional-centers/data";
import { getReferral } from "../data";
import { ReferralActions } from "../decision-dialogs";
import { AddFileDialog, AddUciDialog, EditDetailsDialog } from "../detail-dialogs";
import { emailFailed, eventText, isOpen, nextLine, referralPage, shortCenter, spoken } from "../referrals";
import { ReferralStatusBadge } from "../referrals-table";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ all?: string }>;
}

/** Lines of history shown before "See all" (D-62). */
const SHOWN = 4;
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** The name never goes in the browser's title or history. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.referrals.title };
}

/**
 * REF-04 to REF-07 (D-117): one referral: the clock or the next step, why they
 * need help, what to check before accepting and the history, beside who to call,
 * the details and the files. Below xl it is one column, in the order a call needs.
 */
export default async function ReferralPage({ params, searchParams }: Props) {
  const [{ id }, { all }, can, me] = await Promise.all([params, searchParams, rights(), currentUser()]);
  const r = await getReferral(id);
  if (!r) notFound();
  const { t, terms } = await getWords();
  const w = t.clients.referrals;
  const open = isOpen(r);
  const canWork = can.intake && open;
  return (
    <article aria-labelledby="referral-title" className={`flex flex-col gap-6 ${canWork ? "max-md:pb-20" : ""}`}>
      <Breadcrumb>
        <li>
          <Link href="/referrals">{w.title}</Link>
        </li>
        <li>
          <span aria-current="page">{fullName(r)}</span>
        </li>
      </Breadcrumb>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 id="referral-title">{fullName(r)}</h1>
            <ReferralStatusBadge status={r.status} />
          </div>
          <p className="text-secondary">
            {w.from(terms.serviceLong[r.service], r.regionalCenter.name)} {w.reference} <span className="font-mono whitespace-nowrap">{r.reference}</span>.
          </p>
        </div>
        {canWork && <ReferralActions referral={r} me={me?.id ?? null} />}
      </header>

      {emailFailed(r) && <EmailFailed r={r} />}
      <Where r={r} can={can} />

      {/* Below xl the two columns open up into one, so who to call comes right after why. */}
      <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <Why r={r} />
          {open && <BeforeYouAccept r={r} can={can} />}
          <History r={r} all={all === "history"} />
        </div>
        <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <WhoToCall r={r} />
          <Details r={r} canEdit={canWork} />
          <Files r={r} canAdd={canWork} />
        </div>
      </div>
    </article>
  );
}

/** Call and email the coordinator, from the box that asks for it. */
async function CoordinatorActions({ r }: { r: ReferralDetail }) {
  const w = (await getWords()).t.clients.referrals;
  const { phone, email } = r.coordinator;
  if (!phone && !email) return null;
  return (
    <AlertActions className="max-w-full flex-wrap">
      {phone && (
        <a href={tel(phone)} className="btn" title={phone}>
          <Phone aria-hidden />
          {w.call}
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className="btn">
          <Mail aria-hidden />
          {w.email}
        </a>
      )}
    </AlertActions>
  );
}

/** D-117: the decision is saved, but the coordinator does not know it yet. */
async function EmailFailed({ r }: { r: ReferralDetail }) {
  const w = (await getWords()).t.clients.referrals.box;
  return (
    <Alert color="error" variant="soft" role="status" className="flex-wrap">
      <CircleX aria-hidden />
      <AlertContent className="min-w-0 flex-1 basis-48 sm:basis-64">
        <AlertTitle>{w.emailFailed(r.coordinator.name)}</AlertTitle>
        <AlertDescription>{w.emailFailedText}</AlertDescription>
      </AlertContent>
      <CoordinatorActions r={r} />
    </Alert>
  );
}

function Box({ color, Icon, title, children, actions }: { color?: "error" | "warning" | "info" | "success"; Icon: typeof Clock; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Alert color={color} variant="soft" role="status" className="flex-wrap">
      <Icon aria-hidden />
      <AlertContent className="min-w-0 flex-1 basis-48 sm:basis-64">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{children}</AlertDescription>
      </AlertContent>
      {actions}
    </Alert>
  );
}

/** REF-04, REF-05 (D-117): where the referral stands and what comes next. */
async function Where({ r, can }: { r: ReferralDetail; can: Rights }) {
  const { lang, t, terms, f } = await getWords();
  const w = t.clients.referrals;
  const b = w.box;
  const doer = r.next && (r.next.staff ? b.by(r.next.staff.name) : b.anyone);
  const why = [r.why && `${terms.referralReason[r.why]}.`, r.lastNote].filter(Boolean).join(" ");

  if (r.status === "new") {
    const minutes = r.minutesLeft ?? 0;
    const late = minutes < 0;
    const due = dueText(r.respondBy, r.today, lang);
    return (
      <Box
        color={late ? "error" : minutes < REFERRAL_WARN_HOURS * 60 ? "warning" : "info"}
        Icon={late ? CircleX : Clock}
        title={late ? w.clock.late(left(-minutes, lang)) : w.clock.by(due)}
        actions={<CoordinatorActions r={r} />}
      >
        {late ? w.clock.needed(r.coordinator.name, due) : w.clock.waits(r.coordinator.name)} {w.clock.stops}
        {r.next && <span className="block">{nextLine(r.next, r.today, lang)}. {doer}</span>}
      </Box>
    );
  }
  if (r.status === "accepted") {
    const record = `/individuals/${r.clientId}`;
    return (
      <Box
        color={r.noAuthorization ? "warning" : "success"}
        Icon={r.noAuthorization ? AlertTriangle : CircleCheck}
        title={b.accepted(f.date(r.decidedOn!))}
        actions={
          <AlertActions className="max-w-full flex-wrap">
            {r.noAuthorization && can.authorizations && <Link href={`${record}/authorizations`} className="btn">{b.addAuthorization}</Link>}
            <Link href={record} className="btn">{b.openRecord}</Link>
          </AlertActions>
        }
      >
        {b.acceptedText(fullName(r))} {r.noAuthorization && b.noAuthorization}
      </Box>
    );
  }
  if (r.status === "declined") return <Box Icon={CircleX} title={b.declined(f.date(r.decidedOn!))}>{why}</Box>;
  if (!r.next) return <Box color="warning" Icon={AlertTriangle} title={b.nothing}>{b.nothingText}</Box>;
  const late = r.next.on < r.today;
  return (
    <Box color={late ? "warning" : "info"} Icon={late ? AlertTriangle : Clock} title={nextLine(r.next, r.today, lang)}>
      {doer} {r.status === "waitlisted" && why}
    </Box>
  );
}

/** REF-01, REF-02: the coordinator's own words, and what happened lately. */
async function Why({ r }: { r: ReferralDetail }) {
  const { t, terms } = await getWords();
  const w = t.clients.referrals;
  return (
    <Card className="max-xl:order-1">
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.why}</Heading>
        <MetadataList layout="stack">
          <MetadataItem label={w.reason}><span className="whitespace-pre-line">{r.reason}</span></MetadataItem>
          {r.risks.length > 0 && (
            <MetadataItem label={w.last90}>
              <span className="flex flex-wrap gap-1.5">
                {r.risks.map((risk) => (
                  <Badge key={risk} color="warning" variant="soft" className="whitespace-nowrap">
                    <AlertTriangle aria-hidden />
                    {terms.referralRiskShort[risk]}
                  </Badge>
                ))}
              </span>
            </MetadataItem>
          )}
          {r.behaviors && <MetadataItem label={w.behaviors}><span className="whitespace-pre-line">{r.behaviors}</span></MetadataItem>}
          {r.urgency && <MetadataItem label={w.howSoon}>{terms.referralUrgency[r.urgency]}</MetadataItem>}
        </MetadataList>
      </CardBody>
    </Card>
  );
}

const ROW = "flex items-center gap-3 border-t border-base-200 py-3 last:pb-0";

function Check({ ok, title, text, children }: { ok: boolean; title: string; text: string; children?: React.ReactNode }) {
  return (
    <li className={ROW}>
      {ok ? <CircleCheck aria-hidden className="flex-none text-success" /> : <AlertTriangle aria-hidden className="flex-none text-warning" />}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-secondary">{text}</span>
      </span>
      {children}
    </li>
  );
}

/** REF-06, REF-07 (D-117): the age, the money, a second record and the UCI, before the referral becomes a person here. */
async function BeforeYouAccept({ r, can }: { r: ReferralDetail; can: Rights }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.referrals.check;
  const service = terms.serviceLong[r.service];
  const center = shortCenter(r.regionalCenter);
  const rated = r.centerServices?.filter((s) => s.rateCents !== null) ?? [];
  const match = r.existingClient;
  const openCenter = can.settings && <Link href={`/regional-centers/${r.regionalCenter.id}`} className="btn btn-sm max-sm:min-h-11">{w.openCenter}</Link>;
  return (
    <Card className="max-xl:order-3">
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.title}</Heading>
        <ul className="flex flex-col">
          {r.reviewAge !== null ? (
            <Check ok={false} title={w.review} text={w.reviewText(r.firstName, r.age, service, r.reviewAge)} />
          ) : (
            <Check ok title={w.ageFits} text={r.minAge === null ? w.noAge(r.firstName, r.age) : w.ageText(r.firstName, r.age, service, r.minAge)} />
          )}
          {r.centerServices &&
            (rated.length ? (
              <Check ok title={w.pays(center)} text={`${rated.map((s) => `${f.money(s.rateCents!)} ${terms.unitPer[s.unit]}`).join(", ")}.`} />
            ) : r.centerServices.length ? (
              <Check ok={false} title={w.noRate(center)} text={w.noRateText}>{openCenter}</Check>
            ) : (
              <Check ok={false} title={w.noService(center)} text={w.noServiceText}>{openCenter}</Check>
            ))}
          {match ? (
            <Check ok={match.by === "uci"} title={match.by === "uci" ? w.here(fullName(match)) : w.maybe} text={match.by === "uci" ? w.hereText : w.maybeText(fullName(match), f.date(match.dob))}>
              <Link href={`/individuals/${match.id}`} className="btn btn-sm max-sm:min-h-11">{w.open}</Link>
            </Check>
          ) : (
            <Check ok title={w.notHere(r.firstName)} text={w.notHereText} />
          )}
          {r.uci ? (
            <Check ok title={w.uci} text={w.uciText} />
          ) : (
            <Check ok={false} title={w.noUci} text={w.noUciText(r.coordinator.name)}>{can.intake && <AddUciDialog id={r.id} name={fullName(r)} />}</Check>
          )}
        </ul>
      </CardBody>
    </Card>
  );
}

/** REF-05: what happened, the newest first. */
async function History({ r, all }: { r: ReferralDetail; all: boolean }) {
  const { lang, t, terms } = await getWords();
  const w = t.clients.referrals;
  const events = r.events.toReversed();
  return (
    <Card className="max-xl:order-4">
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.history}</Heading>
        <ul className="flex flex-col">
          {(all ? events : events.slice(0, SHOWN)).map((e, i) => {
            const when = received(e.at, r.today, lang);
            const who = e.by ?? (e.status === "new" && r.source === "form" ? r.coordinator.name : null);
            return (
              <li key={i} className={ROW}>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{eventText(e, r.source, lang)}</span>
                  <span className="text-sm text-secondary">{who ? w.event.by(who, when) : when}</span>
                  {e.reason && <span>{terms.referralReason[e.reason]}.</span>}
                  {e.note && <span className="whitespace-pre-line">{e.note}</span>}
                </span>
              </li>
            );
          })}
        </ul>
        {events.length > SHOWN && (
          <Link href={all ? referralPage(r.id) : `${referralPage(r.id)}?all=history`} scroll={false} className="link link-primary w-fit font-semibold">
            {all ? w.hideHistory : w.seeHistory(events.length)}
          </Link>
        )}
      </CardBody>
    </Card>
  );
}

/** The coordinator and the family, each with a button to call or write. */
async function WhoToCall({ r }: { r: ReferralDetail }) {
  const { lang, t, terms } = await getWords();
  const w = t.clients.referrals;
  const { name, phone, email } = r.coordinator;
  const role = r.guardianRole ? terms.guardianRole[r.guardianRole] : w.guardian;
  const family = r.guardianName ?? (r.guardianPhone ? w.guardian : null);
  return (
    <Card className="max-xl:order-2">
      <CardBody className="gap-3">
        <Heading level={2} size={5}>{w.who}</Heading>
        <ul className="flex flex-col">
          <li className={ROW}>
            <Contact aria-hidden className="flex-none" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{name}</span>
              <span className="text-sm text-secondary">{w.coordinator}</span>
              <span className="text-sm text-secondary">{phone ?? w.noPhone}</span>
            </span>
            {email && (
              <a href={`mailto:${email}`} className="btn btn-square" aria-label={w.emailName(name)}>
                <Mail aria-hidden />
              </a>
            )}
            {phone && (
              <a href={tel(phone)} className="btn btn-square" aria-label={w.callName(name)}>
                <Phone aria-hidden />
              </a>
            )}
          </li>
          {family && (
            <li className={ROW}>
              <UserRound aria-hidden className="flex-none" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{family}</span>
                <span className="text-sm text-secondary">{w.speaks(role, spoken(r.language, lang))}</span>
                <span className="text-sm text-secondary">{r.guardianPhone ?? w.noPhone}</span>
              </span>
              {r.guardianPhone && (
                <a href={tel(r.guardianPhone)} className="btn btn-square" aria-label={w.callName(family)}>
                  <Phone aria-hidden />
                </a>
              )}
            </li>
          )}
        </ul>
      </CardBody>
    </Card>
  );
}

async function Details({ r, canEdit }: { r: ReferralDetail; canEdit: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const none = <span className="text-secondary">{k.notGiven}</span>;
  const living = r.living && terms.livingSituation[r.living];
  // A center no longer in use stays a choice for the referral that has it.
  const centers = canEdit ? (await listRegionalCenters()).filter((c) => c.active || c.id === r.regionalCenter.id).map((c) => ({ id: c.id, name: c.name })) : [];
  return (
    <Card className="max-xl:order-5">
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={5}>{w.details}</Heading>
          {canEdit && <EditDetailsDialog referral={r} centers={centers} />}
        </div>
        <MetadataList layout="stack">
          <MetadataItem label={k.dob}>{f.date(r.dob)} <span className="text-secondary">({r.age})</span></MetadataItem>
          <MetadataItem label={k.uci}>{r.uci ? <MaskedUci uci={r.uci} /> : none}</MetadataItem>
          <MetadataItem label={w.lives}>{living && r.city ? w.livesIn(living, r.city) : (living ?? r.city ?? none)}</MetadataItem>
          <MetadataItem label={w.languageHome}>{r.interpreter ? w.needsInterpreterToo(terms.language[r.language]) : terms.language[r.language]}</MetadataItem>
          <MetadataItem label={w.diagnosis}>{r.diagnosis ?? none}</MetadataItem>
          <MetadataItem label={w.school}>{r.school ?? none}</MetadataItem>
        </MetadataList>
      </CardBody>
    </Card>
  );
}

/** REF-01, REF-03: what came with the referral or after it. A file opens in a new tab. */
async function Files({ r, canAdd }: { r: ReferralDetail; canAdd: boolean }) {
  const w = (await getWords()).t.clients.referrals;
  return (
    <Card className="max-xl:order-6">
      <CardBody className="gap-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={5}>{w.files}</Heading>
          {canAdd && <AddFileDialog id={r.id} />}
        </div>
        {r.files.length ? (
          <ul className="flex flex-col">
            {r.files.map((x) => (
              <li key={x.id} className={`${ROW} row-link-host`}>
                <FileText aria-hidden className="flex-none" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <a href={`/referral-files/${x.id}`} target="_blank" rel="noopener" title={x.fileName} className="link link-hover truncate font-semibold row-link">{x.fileName}</a>
                  <span className="text-sm text-secondary">{fileSize(x.sizeBytes)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary">{canAdd ? w.noFiles : w.noFilesFinal}</p>
        )}
      </CardBody>
    </Card>
  );
}
