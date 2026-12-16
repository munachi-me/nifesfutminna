import { redirect } from "next/navigation";

/** Legacy entry point retained so old verification links land in onboarding. */
export default function CompleteProfile() {
  redirect("/onboarding");
}
