import { NewCall } from "@/components/call-flow";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/user";

export default async function Page({ searchParams }: PageProps<"/new">) {
  const user = await requireUser();
  const { from, next } = await searchParams;
  return (
    <Shell user={user}>
      <NewCall userName={user.name} from={typeof from === "string" ? from : undefined} next={typeof next === "string" ? next : undefined} />
    </Shell>
  );
}
