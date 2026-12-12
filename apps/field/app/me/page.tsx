import Link from "next/link";
import { Avatar, Badge, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { authWords } from "@tendline/i18n";
import { initials } from "@tendline/ui";
import { Bell, ChevronRight, GraduationCap, Newspaper, ShieldCheck } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { OutboxNotice } from "@/components/outbox-sync";
import { signedIn } from "@/lib/session";
import { getWords } from "@/lib/lang";
import { getMyContent } from "../library/data";
import { getNotifications } from "../notifications/data";
import { getMyTraining } from "../training/data";
import { getTitleForm } from "./actions";
import { LanguageSetting, TitleFormSetting } from "./language-setting";
import { SignOutButton } from "./sign-out-button";

export async function generateMetadata() {
  return { title: (await getWords()).t.me.title };
}

/** PLAT-01 VISIT-11: who is signed in on this phone, their language, and the way out (always last). */
export default async function MePage() {
  const [me, training, notices, news, { lang, t, terms }, titleForm] = await Promise.all([signedIn(), getMyTraining(), getNotifications(), getMyContent(), getWords(), getTitleForm()]);
  const auth = authWords(lang);
  const toFinish = training.items.filter((c) => !c.completedOn).length;
  const newsWaiting = news ? news.cards.length + news.more : 0;

  return (
    <>
      <AppBar title={t.me.title} sync />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 lg:pb-12 md:gap-5`}>
        <OutboxNotice />
        {/* A phone reads one column. On a tablet the person and the places are on the left and the settings on the right;
            on a wide screen the person, the places and the settings are three columns. */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start md:gap-5 xl:grid-cols-3">
        <div className="flex flex-col gap-4 md:gap-5 xl:contents">
        <Card className="xl:col-start-1 xl:row-start-1">
          <CardBody className="flex-row items-center gap-3">
            <Avatar color="primary" size="lg" aria-hidden>{initials(null, me.name)}</Avatar>
            <div className="flex min-w-0 flex-col">
              <Heading level={1} size={5} className="truncate" title={me.name}>{me.name}</Heading>
              <span className="truncate text-sm text-base-content/70">{me.title || me.roles.map((r) => terms.staffRole[r]).join(", ")}</span>
              <span className="truncate text-sm text-base-content/70" title={me.email}>{me.email}</span>
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-col gap-4 md:gap-5 xl:col-start-2 xl:row-start-1">
        {/* PLAT-04: visits sent back and credentials to renew. */}
        <Card>
          <CardBody className="p-0">
            <Link href="/notifications" className="flex min-h-16 items-center gap-3 rounded-box px-5 py-4 text-base-content no-underline hover:bg-base-200">
              <Bell aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{t.notices.title}</span>
                <span className="text-sm text-base-content/70">{notices.unread ? t.notices.unread(notices.unread) : t.notices.noneUnread}</span>
              </span>
              {notices.unread > 0 && (
                <Badge color="primary" aria-hidden>
                  {notices.unread}
                </Badge>
              )}
              <ChevronRight aria-hidden className="size-4.5 shrink-0 text-base-content/50" />
            </Link>
          </CardBody>
        </Card>

        {/* CONTENT-02: announcements and library articles from the office. */}
        <Card>
          <CardBody className="p-0">
            <Link href="/library" className="flex min-h-16 items-center gap-3 rounded-box px-5 py-4 text-base-content no-underline hover:bg-base-200">
              <Newspaper aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{t.library.title}</span>
                <span className="text-sm text-base-content/70">{newsWaiting ? t.library.waiting(newsWaiting) : t.library.meText}</span>
              </span>
              {newsWaiting > 0 && (
                <Badge color="primary" aria-hidden>
                  {newsWaiting}
                </Badge>
              )}
              <ChevronRight aria-hidden className="size-4.5 shrink-0 text-base-content/50" />
            </Link>
          </CardBody>
        </Card>

        {training.items.length > 0 && (
          // LMS-02: the courses the office gave this person.
          <Card>
            <CardBody className="p-0">
              <Link href="/training" className="flex min-h-16 items-center gap-3 rounded-box px-5 py-4 text-base-content no-underline hover:bg-base-200">
                <GraduationCap aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{t.me.myTraining}</span>
                  <span className="text-sm text-base-content/70">
                    {toFinish ? t.me.coursesToFinish(toFinish) : t.me.allFinished}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4.5 shrink-0 text-base-content/50" />
              </Link>
            </CardBody>
          </Card>
        )}

        </div>
        </div>

        <div className="flex flex-col gap-4 md:gap-5 xl:col-start-3 xl:row-start-1">
        <LanguageSetting />
        <TitleFormSetting saved={titleForm} />

        <Card>
          <CardBody className="gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{t.me.twoStepOn}</span>
                <span className="text-sm text-base-content/70">{t.me.twoStepText}</span>
              </div>
            </div>
            <SignOutButton label={auth.signOut} />
          </CardBody>
        </Card>
        </div>
        </div>
      </main>
    </>
  );
}
