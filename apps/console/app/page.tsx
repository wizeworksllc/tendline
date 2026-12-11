import { redirect } from "next/navigation";
import { HOME } from "@/lib/brand";

export default function Home() {
  redirect(HOME);
}
