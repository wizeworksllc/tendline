import { redirect } from "next/navigation";

/** Reports opens on the first report in the menu. */
export default function ReportsPage() {
  redirect("/reports/hours");
}
