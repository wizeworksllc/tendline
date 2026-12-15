import type { WebsiteTeamMember } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { initials } from "@tendline/ui";

/** WEB-09: the people the agency shows, in its order, with portraits or initials. */
export function TeamGrid({ team, lang }: { team: WebsiteTeamMember[]; lang: Lang }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
      {team.map((m) => (
        <li key={m.staffId} className="flex flex-col gap-3">
          {/* The person's portrait, or their initials until the agency uploads one. Named in the text below. */}
          {m.portrait ? (
            <img src={m.portrait.src} alt="" width={m.portrait.width ?? 800} height={m.portrait.height ?? 800} loading="lazy" decoding="async" className="aspect-square h-auto w-full rounded-box object-cover" />
          ) : (
            <span aria-hidden className="grid aspect-square w-full place-items-center rounded-box bg-base-200 text-4xl font-semibold text-secondary">
              {initials(null, m.name)}
            </span>
          )}
          <span className="flex flex-col">
            <span className="text-lg font-semibold">{m.name}</span>
            <span className="text-sm text-secondary">{m.title[lang]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
