import { redirect } from "next/navigation";

export default function LegacyServiceRequestPage() {
  redirect("/services#request");
}
