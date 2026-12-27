"use server";

import { navText } from "@tendline/i18n";
import type { MyClientList, MyPlaces, SearchIndex } from "@tendline/contracts";
import { initials } from "@tendline/ui";
import type { PaletteRecord } from "@tendline/ui/search-palette";
import { api, getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";

/** kind picks the icon in the browser; a person has none and shows initials. */
export type FoundRecord = Omit<PaletteRecord, "icon"> & { kind: "person" | "center" | "partner" };

/**
 * PLAT-05: what the consultant app's search finds: the person's own
 * individuals, their Regional Centers and community partners (VISIT-18), and
 * every active colleague, who opens in the directory.
 */
export async function searchRecords(): Promise<FoundRecord[]> {
  const [user, branding, { lang, terms, t }] = await Promise.all([currentUser(), getBranding(), getWords()]);
  if (!user || !branding) return [];
  const read = async <T>(path: string): Promise<T> => {
    const res = await api(path);
    if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
    return (await res.json()) as T;
  };
  const [mine, places, index] = await Promise.all([read<MyClientList>("/me/clients"), read<MyPlaces>("/me/places"), read<SearchIndex>("/search-index")]);
  const word = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding.terminology);
  return [
    ...mine.items.map((c): FoundRecord => {
      const name = `${c.firstName} ${c.lastName}`;
      const short = initials(null, name);
      const place = c.facility ?? c.city;
      return { kind: "person", id: c.id, group: word("clients"), label: name, ...(place ? { description: place } : {}), initials: short, keywords: [short], href: `/individuals/${c.id}` };
    }),
    ...places.centers.map(
      (p): FoundRecord => ({
        kind: "center",
        id: p.id,
        group: word("regionalCenters"),
        label: p.name,
        ...(p.counties.length ? { description: p.counties.join(", ") } : {}),
        initials: initials(p.shortName, p.name),
        ...(p.shortName ? { keywords: [p.shortName] } : {}),
        href: `/regional-centers/${p.id}`,
      }),
    ),
    ...places.partners.map(
      (p): FoundRecord => ({
        kind: "partner",
        id: p.id,
        group: word("communityPartners"),
        label: p.name,
        description: [p.type ? terms.facilityType[p.type] : t.places.privatePay, p.city].filter(Boolean).join(" · "),
        initials: initials(null, p.name),
        href: `/community-partners/${p.id}`,
      }),
    ),
    ...index.staff
      .filter((s) => s.active)
      .map((s): FoundRecord => ({ kind: "person", id: s.id, group: word("staff"), label: s.name, description: s.title, initials: initials(null, s.name), href: `/directory?person=${s.id}` })),
  ];
}
