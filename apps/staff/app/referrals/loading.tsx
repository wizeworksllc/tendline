import { Skeleton } from "@wizeworks/silicaui-react";

/** Shaped like the referrals page: header, tabs, then the list beside one referral. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading referrals" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-10 w-32 rounded-field" />
      </div>
      <Skeleton className="h-10 w-full max-w-xl rounded-field" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-96 w-full rounded-box" />
        <Skeleton className="h-96 w-full rounded-box max-xl:hidden" />
      </div>
    </div>
  );
}
