import { History } from "@/components/history";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/user";

export default async function Page() {
  await requireUser();
  return <Shell signedIn><History /></Shell>;
}
