import { redirect } from "next/navigation";
import { AppBar } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { getWords } from "@/lib/lang";
import { myVisit } from "@/lib/visit";
import { ManualForm } from "./manual-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.checkin.manual.title };
}

export default async function ManualCheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [mine, { t }] = await Promise.all([myVisit(id), getWords()]);
  if (mine.visit.status !== "scheduled") redirect(`/visits/${id}`);
  return (
    <>
      <AppBar start={<BackLink href={`/visits/${id}/check-in`} label={t.checkin.manual.backToScanning} />} title={t.checkin.manual.title} />
      <ManualForm mine={mine} variant="page" />
    </>
  );
}
