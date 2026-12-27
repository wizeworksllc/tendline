import Record from "../(record)/layout";
import Overview from "../(record)/page";

/** D-152: opened by its own address, a form on the customer is a modal over the record. */
export default function OverTheRecord({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Record params={params}>
        <Overview params={params} searchParams={Promise.resolve({})} />
      </Record>
      {children}
    </>
  );
}
