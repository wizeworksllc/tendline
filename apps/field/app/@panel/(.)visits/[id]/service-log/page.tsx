import { OpenLog } from "@/components/service-logs/open-log";

/** D-148: a service log opened from any page, over that page. Its own address opened new shows it over the list. */
export default async function LogOverPage({ params }: { params: Promise<{ id: string }> }) {
  return <OpenLog id={(await params).id} back={null} />;
}
