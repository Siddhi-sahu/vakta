import { deleteOld } from "@/lib/call-store";
import { hasSecret } from "@/lib/secret-text";

/** Vercel calls this once a day, and sends CRON_SECRET with it. See vercel.json. */
export async function GET(request: Request): Promise<Response> {
  if (!hasSecret(request.headers.get("authorization"), process.env.CRON_SECRET)) return new Response(null, { status: 401 });
  try {
    await deleteOld();
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Clean-up failed:", error instanceof Error ? error.name : "unknown error");
    return new Response(null, { status: 500 });
  }
}
