import Behind from "@/app/shifts/page";

/** D-152: the form is a modal over the roster. */
export default function OverIt({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
