import Behind from "@/app/notes/page";

/** D-152: opened by its own address, the form is a modal over the list. */
export default function OverItsList({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
