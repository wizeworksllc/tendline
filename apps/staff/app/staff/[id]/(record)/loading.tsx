import { RecordLoading } from "@/components/record-loading";
import { getWords } from "@/lib/lang";

export default async function Loading() {
  return <RecordLoading label={(await getWords()).t.visits.staff.loadingMember} />;
}
