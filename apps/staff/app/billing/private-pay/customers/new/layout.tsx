import Behind from "@/app/billing/private-pay/customers/page";

/** D-152: opened by its own address, the form is a modal over the page it belongs to. */
export default function OverItsPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
