import type { GoalPoint } from "@tendline/contracts";

const W = 112;
const H = 40;
/** Room for the last point's dot inside the picture. */
const PAD = 6;

/** A goal's last values as a small line, the last one marked. `label` says the same in words. */
export function TrendLine({ points, label, className = "" }: { points: Pick<GoalPoint, "value">[]; label: string; className?: string }) {
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const x = (i: number) => PAD + (i / Math.max(1, points.length - 1)) * (W - 2 * PAD);
  const y = (v: number) => (range ? H - PAD - ((v - low) / range) * (H - 2 * PAD) : H / 2);
  const at = values.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} className={`shrink-0 text-primary ${className}`}>
      <path d={values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(at)} cy={y(values[at]!)} r={5} fill="currentColor" stroke="var(--color-base-100)" strokeWidth={2} />
    </svg>
  );
}
