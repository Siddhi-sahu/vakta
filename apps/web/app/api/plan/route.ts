import { parsePlanInput } from "@vakta/core";
import { prepareCall } from "@/lib/call-store";
import { ApiProblem } from "@/lib/problem";
import { privateRoute, readJson } from "@/lib/route";
import { withinLimit } from "@/lib/usage";

export const POST = privateRoute(async (user, request) => {
  const input = parsePlanInput(await readJson(request));
  if (!input) throw new ApiProblem("invalid");
  return Response.json(await withinLimit(user.id, "plan", () => prepareCall(user.id, input)));
});
