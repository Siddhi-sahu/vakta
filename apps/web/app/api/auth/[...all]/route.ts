import { getAuth } from "@/lib/auth";
import { isRehearsal } from "@/lib/rehearse";

function handle(request: Request) {
  if (isRehearsal()) return new Response("Sign-in is off during a rehearsal.", { status: 404 });
  return getAuth().handler(request);
}

export { handle as GET, handle as POST };
