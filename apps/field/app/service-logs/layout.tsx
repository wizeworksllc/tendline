import { DoneBarProvider } from "@/components/done-bar";

/** The "Submitted" bar goes with the person from a visit back to the list, so it is kept above both (VISIT-19). */
export default function ServiceLogsLayout({ children }: { children: React.ReactNode }) {
  return <DoneBarProvider>{children}</DoneBarProvider>;
}
