"use server";

import { navText, terms as termsIn } from "@tendline/i18n";
import type { SearchIndex } from "@tendline/contracts";
import type { PaletteRecord } from "@tendline/ui/search-palette";
import { api, getBranding } from "@/lib/api";
import { fullName } from "@/lib/clients";
import { initials } from "@tendline/ui";
import { navFor } from "@/lib/nav";
import { staffLang } from "@/lib/lang";
import { currentUser } from "@/lib/session";

/**
 * PLAT-05: the people the search palette can open, for the signed-in role.
 * A role that cannot open the Staff page does not find staff here either.
 */
export async function searchRecords(): Promise<PaletteRecord[]> {
  const user = await currentUser();
  const branding = await getBranding();
  if (!user || !branding) return [];
  const res = await api("/search-index");
  if (!res.ok) throw new Error(`GET /search-index failed with ${res.status}`);
  const index = (await res.json()) as SearchIndex;
  const lang = await staffLang();
  const terms = termsIn(lang);
  const t = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding.terminology);
  const places = new Set(navFor(user.roles).map((e) => e.id));

  const clients = places.has("clients")
    ? index.clients.map((c): PaletteRecord => {
        const name = fullName(c);
        const parts = [c.uci && `UCI ${c.uci}`, c.status !== "active" && terms.clientStatus[c.status]].filter(Boolean);
        const short = initials(null, name);
        return {
          id: c.id,
          group: t("clients"),
          label: c.preferredName ? `${name} (${c.preferredName})` : name,
          ...(parts.length ? { description: parts.join(" · ") } : {}),
          initials: short,
          keywords: [c.uci ?? "", short, short.split("").join(".") + "."].filter(Boolean),
          href: `/individuals/${c.id}`,
        };
      })
    : [];
  const staff = places.has("staff")
    ? index.staff.map(
        (s): PaletteRecord => ({
          id: s.id,
          group: t("staff"),
          label: s.name,
          description: s.active ? s.title : `${s.title} · ${t("inactive")}`,
          initials: initials(null, s.name),
          href: `/staff/${s.id}`,
        }),
      )
    : [];
  return [...clients, ...staff];
}
