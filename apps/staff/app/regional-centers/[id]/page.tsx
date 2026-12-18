import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWords } from "@/lib/lang";
import { CenterDetail } from "../center-detail";
import { getRegionalCenter } from "../data";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [center, { t }] = await Promise.all([getRegionalCenter((await params).id), getWords()]);
  return { title: center?.name ?? t.shared.settingsNav.notFound };
}

export default async function RegionalCenterPage({ params }: Props) {
  const center = await getRegionalCenter((await params).id);
  if (!center) notFound();
  return <CenterDetail center={center} />;
}
