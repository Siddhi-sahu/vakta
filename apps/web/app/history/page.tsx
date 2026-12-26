import { History } from "@/components/history";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/user";

export default async function Page() {
  return <Shell user={await requireUser()}><History /></Shell>;
}
