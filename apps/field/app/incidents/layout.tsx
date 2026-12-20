import { DoneBarProvider } from "@/components/done-bar";

/** The "Report sent" bar goes with the person from the form back to the list, so it is kept above both (QA-01, D-100). */
export default function IncidentsLayout({ children }: { children: React.ReactNode }) {
  return <DoneBarProvider>{children}</DoneBarProvider>;
}
