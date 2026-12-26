import { PastCall } from "@/components/history";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/user";

export default async function Page({ params }: PageProps<"/history/[id]">) {
  const user = await requireUser();
  return <Shell user={user}><PastCall id={(await params).id} /></Shell>;
}
