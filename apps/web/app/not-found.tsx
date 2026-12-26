import { Message } from "@/components/message";
import { Shell } from "@/components/shell";

export default function NotFound() {
  return <Shell user={null}><Message kind="missing" /></Shell>;
}
