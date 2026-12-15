"use client";

import { Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { ABOUT_INTRO_MAX, ABOUT_MISSION_MAX, ABOUT_STORY_MAX, MAX_POINTS, POINT_BODY_MAX, POINT_TITLE_MAX, type WebsiteAbout, type WebsitePoint } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { saveAbout } from "./actions";

type Values = Record<string, string> | null;

/** WEB-14: the line under the heading and the story, in both languages. */
function WordsFields({ about, values }: { about: WebsiteAbout; values: Values }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.about;
  const v = (key: string, saved: string | undefined) => values?.[key] ?? saved ?? "";
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      <TextAreaField label={s.inEnglish(w.intro)} name="introEn" defaultValue={v("introEn", about.intro?.en)} maxLength={ABOUT_INTRO_MAX} rows={2} hint={w.introHint} />
      <TextAreaField label={s.inSpanish(w.intro)} name="introEs" defaultValue={v("introEs", about.intro?.es)} maxLength={ABOUT_INTRO_MAX} rows={2} />
      <TextAreaField label={s.inEnglish(w.story)} name="storyEn" defaultValue={v("storyEn", about.story?.en)} maxLength={ABOUT_STORY_MAX} rows={10} hint={w.storyHint} />
      <TextAreaField label={s.inSpanish(w.story)} name="storyEs" defaultValue={v("storyEs", about.story?.es)} maxLength={ABOUT_STORY_MAX} rows={10} />
    </div>
  );
}

/** WEB-14: the mission, in both languages. */
function MissionFields({ about, values }: { about: WebsiteAbout; values: Values }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.about;
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      <TextAreaField label={s.inEnglish(w.mission)} name="missionEn" defaultValue={values?.missionEn ?? about.mission?.en ?? ""} maxLength={ABOUT_MISSION_MAX} rows={4} hint={w.missionHint} />
      <TextAreaField label={s.inSpanish(w.mission)} name="missionEs" defaultValue={values?.missionEs ?? about.mission?.es ?? ""} maxLength={ABOUT_MISSION_MAX} rows={4} />
    </div>
  );
}

/** WEB-14: values or ways the agency is different: a title and a sentence each, every row in both languages. */
function PointFields({ points, values }: { points: WebsitePoint[]; values: Values }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website.about;
  const v = (key: string, saved: string | undefined) => values?.[key] ?? saved ?? "";
  return (
    <>
      <p className="field-description">{w.pointsHint(MAX_POINTS)}</p>
      {Array.from({ length: MAX_POINTS }, (_, i) => (
        <div key={i} className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-base-300 pt-3 first-of-type:border-t-0 sm:grid-cols-2">
          <TextField label={s.inEnglish(w.pointTitle(i + 1))} name={`point${i}TitleEn`} defaultValue={v(`point${i}TitleEn`, points[i]?.title.en)} maxLength={POINT_TITLE_MAX} />
          <TextField label={s.inSpanish(w.pointTitle(i + 1))} name={`point${i}TitleEs`} defaultValue={v(`point${i}TitleEs`, points[i]?.title.es)} maxLength={POINT_TITLE_MAX} />
          <TextField label={s.inEnglish(w.pointBody(i + 1))} name={`point${i}BodyEn`} defaultValue={v(`point${i}BodyEn`, points[i]?.body?.en)} maxLength={POINT_BODY_MAX} />
          <TextField label={s.inSpanish(w.pointBody(i + 1))} name={`point${i}BodyEs`} defaultValue={v(`point${i}BodyEs`, points[i]?.body?.es)} maxLength={POINT_BODY_MAX} />
        </div>
      ))}
    </>
  );
}

/** WEB-14: the about page's four parts, each with what it shows now and its own dialog. */
export function AboutPage({ about }: { about: WebsiteAbout }) {
  const { t, lang } = useWords();
  const w = t.settings.website.about;
  const rows = [
    {
      part: "words" as const,
      name: w.words,
      line: about.story ? w.set : w.defaultLine,
      size: "xl" as const,
      fields: (v: Values) => <WordsFields about={about} values={v} />,
    },
    { part: "mission" as const, name: w.mission, line: about.mission?.[lang] ?? w.notSet, size: "lg" as const, fields: (v: Values) => <MissionFields about={about} values={v} /> },
    { part: "values" as const, name: w.values, line: about.values.length ? w.count(about.values.length) : w.notSet, size: "xl" as const, fields: (v: Values) => <PointFields points={about.values} values={v} /> },
    {
      part: "different" as const,
      name: w.different,
      line: about.different.length ? w.count(about.different.length) : w.notSet,
      size: "xl" as const,
      fields: (v: Values) => <PointFields points={about.different} values={v} />,
    },
  ];
  return (
    <>
      <div className="flex flex-col gap-1">
        <Heading level={2} size={5} id="about-page">{w.heading}</Heading>
        <p className="text-secondary">{w.text}</p>
      </div>
      <Card>
        <CardBody className="gap-0 px-5 py-1 sm:px-6">
          <ul>
            {rows.map((r) => (
              <li key={r.part} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 py-4 first:border-t-0">
                <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
                  <span className="font-semibold">{r.name}</span>
                  <span className="line-clamp-1 text-sm text-secondary">{r.line}</span>
                </span>
                <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={w.edit(r.name)} action={saveAbout.bind(null, r.part)} submitLabel={t.common.save} size={r.size}>
                  {r.fields}
                </FormDialog>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
