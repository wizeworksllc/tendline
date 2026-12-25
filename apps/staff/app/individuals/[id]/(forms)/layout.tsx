import Overview from "../(record)/page";
import Record from "../(record)/layout";

/** D-152: opened by its own address, a form on the record is a modal over the record. */
export default function OverTheRecord({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Record params={params}>
        <Overview params={params} />
      </Record>
      {children}
    </>
  );
}
