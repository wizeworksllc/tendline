import Log from "../page";

/** D-152: opened by its own address, the form is a modal over the log. */
export default function OverTheLog({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Log params={params} />
      {children}
    </>
  );
}
