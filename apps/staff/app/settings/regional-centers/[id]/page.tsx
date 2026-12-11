import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CenterDetail } from "../center-detail";
import { getRegionalCenter } from "../data";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const center = await getRegionalCenter((await params).id);
  return { title: center?.name ?? "Not found" };
}

export default async function RegionalCenterPage({ params }: Props) {
  const center = await getRegionalCenter((await params).id);
  if (!center) notFound();
  return <CenterDetail center={center} />;
}
