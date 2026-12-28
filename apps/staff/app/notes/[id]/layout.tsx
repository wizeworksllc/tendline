import Behind from "@/app/notes/page";

/** D-152: opened by its own address, the note is beside its list. */
export default function BesideItsList({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
