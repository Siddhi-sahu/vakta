"use client";

import { Message } from "@/components/message";
import { Shell } from "@/components/shell";

export default function ErrorPage() {
  return <Shell user={null}><Message kind="broken" /></Shell>;
}
