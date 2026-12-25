import Behind from "../page";

/** D-152: the form is a modal over the shift. */
export default function OverIt({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
