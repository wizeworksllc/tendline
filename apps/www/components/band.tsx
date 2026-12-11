import { Heading, Text } from "@wizeworks/silicaui-react";

/** paper: the page colour. white: a lighter band between paper ones. graphite: the brand's dark band. */
export type Tone = "paper" | "white" | "graphite";

const TONE = { paper: "bg-base-200", white: "bg-base-100", graphite: "bg-base-100" } as const;

/** One full-width band of the page, with the content held to the site's width. */
export function Band({ tone = "paper", id, label, className = "", children }: {
  tone?: Tone;
  id?: string;
  /** The id of the heading that names this band. */
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={label}
      data-theme={tone === "graphite" ? "tendline-graphite" : undefined}
      className={`${TONE[tone]} py-16 text-base-content sm:py-20 lg:py-24 ${className}`}
    >
      <Width>{children}</Width>
    </section>
  );
}

export function Width({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 lg:px-10 ${className}`}>{children}</div>;
}

/** A band's heading and the sentence under it. */
export function BandHead({ id, heading, intro, level = 2 }: { id: string; heading: string; intro?: string; level?: 1 | 2 }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <Heading id={id} level={level} size={level === 1 ? "display-2" : "display-3"}>{heading}</Heading>
      {intro && <Text variant="lead" className="text-secondary">{intro}</Text>}
    </div>
  );
}

/** Plain statements under a heading. */
export function Points({ points }: { points: readonly string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5">
      {points.map((p) => <li key={p}>{p}</li>)}
    </ul>
  );
}

/** Named things in columns, each under a rule. */
export function Ruled({ items, min = "15rem" }: { items: readonly { title: string; text: string }[]; min?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-6" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))` }}>
      {items.map((i) => (
        <li key={i.title} className="flex flex-col gap-1.5 border-t-2 border-base-content pt-4">
          <span className="font-semibold">{i.title}</span>
          <span className="text-secondary">{i.text}</span>
        </li>
      ))}
    </ul>
  );
}
