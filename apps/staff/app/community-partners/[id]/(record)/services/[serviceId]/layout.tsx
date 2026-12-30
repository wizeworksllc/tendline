import Behind from "@/app/community-partners/[id]/(record)/services/page";

/** D-152: opened by its own address, the record is beside its list. */
export default function BesideItsList({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
