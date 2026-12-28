"use server";

import type { CrisisClientRow } from "@tendline/contracts";
import { crisisCallWords } from "@tendline/i18n";
import type { CrisisCallInfo } from "@tendline/ui/crisis-call";
import { api } from "@/lib/api";
import { fullName } from "@/lib/clients";
import { until } from "@/lib/crisis";
import { staffLang } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { onCallWeek } from "./crisis/data";

/** CRISIS-07: what the crisis call box shows, asked for when it opens. Only someone who may log a call gets the names. */
export async function loadCrisisCall(): Promise<CrisisCallInfo> {
  const [can, lang, me] = await Promise.all([rights(), staffLang(), currentUser()]);
  if (!can.see.crisisCalls) return { onCall: null, people: [] };
  const [week, people] = await Promise.all([onCallWeek(), can.crisisLog ? clients() : []]);
  const w = crisisCallWords(lang);
  const now = week.now && { ...week.now, until: until(week.now.end, week.today.day, lang) };
  return {
    onCall: !now ? w.nobody : now.staff.id === me?.id ? w.youOnCall(now.until) : w.onCall(now.staff.name, now.until),
    people: people.map((c) => ({ id: c.id, name: fullName(c), detail: c.facility ?? w.atHome(c.city), uci: c.uci, mine: c.mine, plan: c.plan })),
  };
}

async function clients(): Promise<CrisisClientRow[]> {
  const res = await api("/crisis-clients");
  if (!res.ok) throw new Error(`GET /crisis-clients failed with ${res.status}`);
  return ((await res.json()) as { items: CrisisClientRow[] }).items;
}
