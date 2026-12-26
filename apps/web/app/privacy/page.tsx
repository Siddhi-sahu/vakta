import type { Metadata } from "next";
import { Privacy } from "@/components/privacy";
import { Shell } from "@/components/shell";
import { getUser } from "@/lib/user";

export const metadata: Metadata = { title: "Privacy" };

export default async function Page() {
  return <Shell user={await getUser()}><Privacy /></Shell>;
}
