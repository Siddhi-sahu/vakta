import "server-only";
import { ApiProblem, PROBLEMS } from "./problem";
import { isRehearsal } from "./rehearse";
import { getUser, type CurrentUser } from "./user";

/** Wraps every private route: only our own pages, only signed-in users, and no details in errors. */
export function privateRoute<Context = unknown>(handler: (user: CurrentUser, request: Request, context: Context) => Promise<Response>) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      if (isRehearsal()) throw new ApiProblem("not_found");
      if (request.method !== "GET" && !fromOurPages(request)) throw new ApiProblem("forbidden");
      const user = await getUser();
      if (!user) throw new ApiProblem("signed_out");
      const response = await handler(user, request, context);
      response.headers.set("cache-control", "private, no-store");
      return response;
    } catch (error) {
      const code = error instanceof ApiProblem ? error.code : "unavailable";
      if (!(error instanceof ApiProblem)) {
        // Database errors can quote the data they were given, so only log what kind they were.
        const known = error instanceof Error && ["SarvamError", "BadReply"].includes(error.constructor.name);
        const message = error instanceof Error ? (known || error.message.startsWith("Missing settings") ? error.message : error.name) : "unknown error";
        console.error(`${request.method} ${new URL(request.url).pathname} failed:`, message);
      }
      return Response.json({ error: code }, { status: PROBLEMS[code], headers: { "cache-control": "private, no-store" } });
    }
  };
}

function fromOurPages(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** Reads at most `max` bytes, whatever size the browser claims to send. */
export async function readBody(request: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > max) throw new ApiProblem("too_large");
    chunks.push(chunk);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await readBody(request, 20_000);
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(body));
    if (typeof value === "object" && value !== null) return value as Record<string, unknown>;
  } catch {
    // Handled below.
  }
  throw new ApiProblem("invalid");
}
