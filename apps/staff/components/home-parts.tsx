// D-132: the shared home page parts (`@tendline/ui/home-parts`) with the office
// app's link and words. A home uses these and writes none of its own.
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import * as Parts from "@tendline/ui/home-parts";
import * as Board from "@tendline/ui/today-board";
import type { TodoItem } from "@tendline/ui/home-parts";
import { AlertTriangle, CircleX, Clock } from "@tendline/ui/icons";
import type { ActLine } from "./act-list";

export { todoAll } from "@/lib/home";
export { HomePanels, HomeRows, PanelEmpty, PANEL_ROWS, RowText, TODO_ROWS, type TodoItem } from "@tendline/ui/home-parts";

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

export function PanelLink(props: NoLink<ComponentProps<typeof Parts.PanelLink>>) {
  return <Parts.PanelLink {...props} link={Link} />;
}

export function HomePanelLoading(props: ComponentProps<typeof Parts.HomePanelLoading>) {
  return <Parts.HomePanelLoading {...props} />;
}

export function HomeTodo(props: NoLink<ComponentProps<typeof Parts.HomeTodo>>) {
  return <Parts.HomeTodo {...props} link={Link} />;
}

/** D-173: a panel and its rows in the look of Today's cards. */
export function TodayPanel(props: NoLink<ComponentProps<typeof Board.BoardPanel>>) {
  return <Board.BoardPanel {...props} link={Link} />;
}

export function TodayRow(props: NoLink<ComponentProps<typeof Board.BoardPanelRow>>) {
  return <Board.BoardPanelRow {...props} link={Link} />;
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

/**
 * The jobs a home's helpers list (`ActLine`, pure and tested) as To do rows. `tone`
 * says how soon each one is due; a line with nothing to do about it has no button.
 */
export function todoFrom(lines: ActLine[], tone: (line: ActLine) => TodoItem["tone"]): TodoItem[] {
  return lines.map((x) => {
    const t = tone(x);
    return {
      id: x.key,
      what: x.label,
      why: x.text,
      tone: t,
      icon: TODO_ICON[t],
      action: x.act && x.href ? <TodoLink href={x.href}>{x.act}</TodoLink> : null,
    };
  });
}
