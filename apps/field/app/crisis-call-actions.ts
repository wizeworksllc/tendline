"use server";

import { crisisCallWords } from "@tendline/i18n";
import { roleCan } from "@tendline/contracts";
import type { CrisisCallInfo } from "@tendline/ui/crisis-call";
import { fullName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { crisisClients, onCallNow } from "./crisis/data";

/** CRISIS-07: what the crisis call box shows, asked for when it opens. Only someone who may log a call gets the names. */
export async function loadCrisisCall(): Promise<CrisisCallInfo> {
  const me = await signedIn();
  if (!roleCan(me.roles, "crisis_log", "read")) return { onCall: null, people: [] };
  const [week, people, { lang, f }] = await Promise.all([onCallNow(), roleCan(me.roles, "crisis_log", "write") ? crisisClients() : [], getWords()]);
  const w = crisisCallWords(lang);
  const now = week.now && { ...week.now, until: f.when(week.now.end, week.today.day) };
  return {
    onCall: !now ? w.nobody : now.staff.id === me.id ? w.youOnCall(now.until) : w.onCall(now.staff.name, now.until),
    // The full name, as on the crisis line's own list: the right person has to be picked the first time.
    people: people.map((c) => ({ id: c.id, name: fullName(c), detail: c.facility ?? w.atHome(c.city), uci: c.uci, mine: c.mine, plan: c.plan })),
  };
}
