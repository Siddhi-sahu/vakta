import { sortSpoken } from "@vakta/core";
import { ApiProblem } from "@/lib/problem";
import { privateRoute, readBody } from "@/lib/route";
import { getSarvam } from "@/lib/sarvam";
import { withinLimit } from "@/lib/usage";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["audio/webm", "audio/mp4", "audio/ogg"];

/** Turns a spoken message into the parts of the form. */
export const POST = privateRoute(async (user, request) => {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
  if (!TYPES.includes(type)) throw new ApiProblem("invalid");
  const audio = await readBody(request, MAX_BYTES);
  if (audio.byteLength === 0) throw new ApiProblem("no_speech");
  const text = await withinLimit(user.id, "recording", () => getSarvam().transcribe(new Blob([audio], { type })));
  if (!text) throw new ApiProblem("no_speech");
  return Response.json(await sortSpoken(getSarvam(), text.slice(0, 2000)));
});
