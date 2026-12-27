import Behind from "@/app/community-partners/[id]/(record)/sessions/page";

/** D-152: opened by its own address, the form is a modal over the list it belongs to. */
export default function OverItsList({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
