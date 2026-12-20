import { DoneBarProvider } from "@/components/done-bar";

/** The "Time logged" bar goes with the person from the form back to the list, so it is kept above both (TIME-01, D-101). */
export default function TimeLayout({ children }: { children: React.ReactNode }) {
  return <DoneBarProvider>{children}</DoneBarProvider>;
}
