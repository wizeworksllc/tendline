import Behind from "@/app/library/questions/page";

/** D-152: opened by its own address, the form is a modal over the page it belongs to. */
export default function WithItsList({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Behind searchParams={Promise.resolve({})} />
      {children}
    </>
  );
}
