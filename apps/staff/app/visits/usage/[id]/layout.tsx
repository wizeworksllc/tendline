import Behind from "@/app/visits/~/list/page";

/** D-152: opened by its own address, the record is beside its list. */
export default function BesideItsList({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({ show: "usage" })} />
      {children}
    </>
  );
}
