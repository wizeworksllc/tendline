import { Card, CardBody, Heading, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { readMinutesOf, type CaptionLanguage } from "@tendline/contracts";
import { courseBuilderWords, type Lang } from "@tendline/i18n";
import { ContentBody } from "../content/content-body";
import { blockOf, isBlank, type LessonForm } from "./draft";
import { length } from "./lines";

/**
 * LMS-05: the page being written, as it looks on a phone, beside the form (OTrnWrite).
 * It draws the words with the same parts as the real lesson. In Spanish, a word not
 * written yet shows in English, as it does for a reader.
 */
export function LessonPreview({ form, writing, lang, place, picture }: { form: LessonForm; writing: CaptionLanguage; lang: Lang; place: { n: number; total: number }; picture: (fileId: string) => string }) {
  const t = courseBuilderWords(lang).lesson;
  const blocks = (writing === "es" && !isBlank(form.blocks.es) ? form.blocks.es : form.blocks.en).filter((b) => b.text.trim() || b.picture).map(blockOf);
  const say = (x: { en: string; es: string }) => (writing === "es" && x.es.trim()) || x.en;
  const locale = writing === "es" ? "es-US" : "en-US";
  return (
    <section aria-labelledby="what-people-see" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Heading level={2} size={5} id="what-people-see">{t.preview}</Heading>
        <span className="text-sm text-secondary">{t.onPhone}</span>
      </div>
      <div className="flex flex-col gap-3 rounded-[1.75rem] border border-base-300 p-3.5" lang={writing}>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-secondary">{blocks.length ? t.readFor(place.n, place.total, length(readMinutesOf(blocks), lang)) : t.crumb(place.n)}</span>
          <Heading level={3} size={4}>{say(form.title) || courseBuilderWords(lang).untitled}</Heading>
        </div>
        {blocks.length > 0 && (
          <Card>
            <CardBody className="p-3.5">
              <ContentBody blocks={blocks} media={{ href: picture, locale }} />
            </CardBody>
          </Card>
        )}
        {form.questions.map((q, i) => (
          <Card key={q.key}>
            <CardBody className="gap-2 p-3.5">
              <span className="text-sm text-secondary">{t.questionOf(i + 1, form.questions.length)}</span>
              <span className="font-semibold">{say(q) || t.question(i + 1)}</span>
              {/* A picture of the question: the real one is answered in the lesson. */}
              <RadioGroup value="" disabled aria-label={t.questionOf(i + 1, form.questions.length)}>
                {q.choices.map((c) => (
                  <RadioOption key={c.key} value={String(c.key)}>
                    {say(c)}
                  </RadioOption>
                ))}
              </RadioGroup>
            </CardBody>
          </Card>
        ))}
      </div>
      <p className="text-sm text-secondary">{t.asYouType}</p>
    </section>
  );
}
