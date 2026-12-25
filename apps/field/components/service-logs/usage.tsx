"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CLIENT_SERVICES, type UsageMonth } from "@tendline/contracts";
import { usageWords } from "@tendline/i18n";
import { UsageCards, UsageList, UsageMonthBar, type UsageApp } from "@tendline/ui/usage";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { clientName } from "@/lib/format";
import { openUsageHref, viewFilter } from "@/lib/usage";

function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return { path: "/service-logs", params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), link: Link, words: usageWords(lang), f };
}

/** VISIT-31 (D-153): the month and its three cards, on top of Service logs. The shared parts (`@tendline/ui/usage`) with this app's router and words. */
export function MonthUsage({ usage }: { usage: UsageMonth }) {
  const app = useUsageApp();
  return (
    <section aria-label={app.words.usage} className="flex flex-col gap-4">
      <UsageMonthBar month={usage.month} today={usage.today} app={app} />
      <UsageCards usage={usage} app={app} />
    </section>
  );
}

/** VISIT-31: Service logs with View set to Usage. */
export function UsageView({ usage }: { usage: UsageMonth }) {
  const app = useUsageApp();
  const { t, terms, lang } = useWords();
  return (
    <UsageList
      usage={usage}
      view={viewFilter(lang)}
      services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
      app={app}
      index={t.index}
      links={{ open: (id) => openUsageHref(id, usage.month), name: clientName, uci: false }}
    />
  );
}
