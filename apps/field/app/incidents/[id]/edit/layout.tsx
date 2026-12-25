import Incidents from "@/app/incidents/page";

/** D-152: opened by its own address, the form is a modal over the incident. */
export default function OverTheIncident({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Incidents searchParams={params.then(({ id }) => ({ open: id }))} />
      {children}
    </>
  );
}
