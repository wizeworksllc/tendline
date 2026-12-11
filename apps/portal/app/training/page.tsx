import { notFound, redirect } from "next/navigation";
import { EmptyState } from "@wizeworks/silicaui-react";
import type { PortalTraining } from "@tendline/contracts";
import { AgencyMark } from "@tendline/ui/agency-mark";
import { GraduationCap } from "@tendline/ui/icons";
import { CourseCard } from "@/components/course-card";
import { LanguageLink, PAGE, TopBar } from "@/components/top-bar";
import { apiJson, getBranding } from "@/lib/api";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";

export async function generateMetadata() {
  const { t } = await words(await signedIn());
  return { title: t.training };
}

/**
 * PORTAL-04: the courses staff assigned to this person. One course opens
 * straight away; more than one are listed, unfinished first.
 */
export default async function TrainingPage() {
  const branding = await getBranding();
  const me = await signedIn();
  const training = await apiJson<PortalTraining>("/portal/training");
  if (!branding || !training) notFound();
  if (training.items.length === 1) redirect(`/training/${training.items[0]!.enrollmentId}`);
  const { lang, t } = await words(me);

  return (
    <>
      <TopBar
        mark={<AgencyMark branding={branding} size="sm" />}
        title={t.training}
        language={<LanguageLink to={lang === "en" ? "es" : "en"} label={t.otherLanguage} back="/training" />}
      />
      <main className={`${PAGE} flex flex-col gap-3.5 md:gap-5`}>
        {training.items.length ? (
          <>
            <p className="max-w-prose text-sm text-secondary md:text-base">{t.trainingLede}</p>
            <div className="grid gap-3.5 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
              {training.items.map((c) => (
                <CourseCard key={c.enrollmentId} course={c} lang={lang} t={t} today={training.today} showClient={me.clients.length > 1} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState icon={<GraduationCap aria-hidden />} title={t.noTraining} description={t.noTrainingBody} className="mt-8" />
        )}
      </main>
    </>
  );
}
