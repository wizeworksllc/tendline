import { OpenLog } from "@/app/approvals/open-log";

/** D-148: a service log opened from any page, over that page. Its own address opened new shows it over the list. */
export default async function LogOverPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ id }, { view }] = await Promise.all([params, searchParams]);
  return <OpenLog id={id} view={view} back={null} />;
}
