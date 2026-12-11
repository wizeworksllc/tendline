import { encode } from "uqr";

export interface QrImageProps {
  /** What the code holds. Never client data (CLAUDE.md: no PHI in QR codes). */
  value: string;
  /** What a screen reader says in place of the picture. */
  label: string;
  /** Width and height in CSS pixels. */
  size?: number;
  className?: string;
}

/**
 * A QR code drawn as one SVG path. Always black on white with a quiet border,
 * in light and dark themes alike: scanners need that contrast.
 */
export function QrImage({ value, label, size = 192, className }: QrImageProps) {
  const { data } = encode(value, { ecc: "M", border: 2 });
  const n = data.length;
  let d = "";
  data.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) d += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${n} ${n}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={n} height={n} fill="white" />
      <path d={d} fill="black" />
    </svg>
  );
}
