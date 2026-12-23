// D-132: the shared home page parts (`@tendline/ui/home-parts`) with the console's
// link. A home uses these and writes none of its own.
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import * as Parts from "@tendline/ui/home-parts";
import type { TodoItem } from "@tendline/ui/home-parts";
import { AlertTriangle, CircleX, Clock } from "@tendline/ui/icons";

export { HomePanels, HomeRows, PanelEmpty, PANEL_ROWS, TODO_ROWS, type TodoItem } from "@tendline/ui/home-parts";

type NoLink<T> = Omit<T, "link">;

export function HomePanel(props: NoLink<ComponentProps<typeof Parts.HomePanel>>) {
  return <Parts.HomePanel {...props} link={Link} />;
}

export function HomeRow(props: NoLink<ComponentProps<typeof Parts.HomeRow>>) {
  return <Parts.HomeRow {...props} link={Link} />;
}

export function HomeNumber(props: NoLink<ComponentProps<typeof Parts.HomeNumber>>) {
  return <Parts.HomeNumber {...props} link={Link} />;
}

export function HomePanelLoading(props: ComponentProps<typeof Parts.HomePanelLoading>) {
  return <Parts.HomePanelLoading {...props} />;
}

export function HomeTodo(props: NoLink<ComponentProps<typeof Parts.HomeTodo>>) {
  return <Parts.HomeTodo {...props} link={Link} />;
}

/** A To do job's one button: a plain small button that opens the page where the job is done. */
export function TodoLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="btn btn-sm whitespace-nowrap max-sm:min-h-11">
      {children}
    </Link>
  );
}

/** The icon each tone wears in To do: blocks work now, act soon, on its way. */
export const TODO_ICON: Record<TodoItem["tone"], ReactNode> = {
  error: <CircleX />,
  warning: <AlertTriangle />,
  waiting: <Clock />,
};
