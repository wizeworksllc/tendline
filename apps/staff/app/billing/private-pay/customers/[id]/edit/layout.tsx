import Behind from "@/app/billing/private-pay/customers/[id]/page";

/** D-152: opened by its own address, the form is a modal over the page it belongs to. */
export default function OverItsPage({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
