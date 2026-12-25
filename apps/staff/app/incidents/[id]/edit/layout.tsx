import Behind from "@/app/incidents/[id]/page";

/** D-152: opened by its own address, the form is a modal over the page it belongs to. */
export default function OverItsPage({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Behind params={params} />
      {children}
    </>
  );
}
