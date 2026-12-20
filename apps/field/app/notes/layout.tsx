import { DoneBarProvider } from "@/components/done-bar";

/** The "Signed" bar goes with the person from a note back to the list, so it is kept above both (VISIT-19). */
export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return <DoneBarProvider>{children}</DoneBarProvider>;
}
