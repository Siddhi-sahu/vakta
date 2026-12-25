import { PastCall } from "@/components/history";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/user";

export default async function Page({ params }: PageProps<"/history/[id]">) {
  await requireUser();
  return <Shell signedIn><PastCall id={(await params).id} /></Shell>;
}
