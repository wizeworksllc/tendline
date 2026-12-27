import Behind from "@/app/staff/[id]/(record)/page";

/** D-152: opened by its own address, the lists are beside the record. */
export default function BesideTheRecord({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
