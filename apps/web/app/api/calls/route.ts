import { isId, SCENARIOS, type Scenario } from "@vakta/core";
import { listCalls, makePracticeCall } from "@/lib/call-store";
import { ApiProblem } from "@/lib/problem";
import { privateRoute, readJson } from "@/lib/route";
import { withinLimit } from "@/lib/usage";

export const maxDuration = 60;

export const GET = privateRoute(async (user) => Response.json(await listCalls(user.id)));

/** Runs a practice call from an approved plan. Real calls go through [id]/dial. */
export const POST = privateRoute(async (user, request) => {
  const { id, scenario } = await readJson(request);
  if (!isId(id) || !SCENARIOS.includes(scenario as Scenario)) throw new ApiProblem("invalid");
  return Response.json(await withinLimit(user.id, "practice_call", () => makePracticeCall(user.id, id, scenario as Scenario)));
});
