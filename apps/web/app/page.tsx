import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { Welcome } from "@/components/welcome";
import { isRehearsal } from "@/lib/rehearse";
import { getUser } from "@/lib/user";

export default async function Page({ searchParams }: PageProps<"/">) {
  const { error } = await searchParams;
  // A rehearsal is always signed in, so show this screen anyway.
  if (!isRehearsal() && (await getUser())) redirect("/new");
  return <Shell signedIn={false}><Welcome failed={error !== undefined} /></Shell>;
}
