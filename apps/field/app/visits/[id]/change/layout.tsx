import Schedule from "@/app/schedule/page";
import Visit from "../(view)/page";

/** D-152: opened by its own address, the form is a modal over the page it belongs to. */
export default function OverTheVisit({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Schedule searchParams={Promise.resolve({})} />
      <Visit params={params} searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
