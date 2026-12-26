import { cleanText, isCallTime } from "@vakta/core";
import { dialCall } from "@/lib/real-call";
import { checkPasscode } from "@/lib/passcode";
import { ApiProblem } from "@/lib/problem";
import { privateRoute, readJson } from "@/lib/route";

export const maxDuration = 60;

/** Rings a real phone, once. */
export const POST = privateRoute<{ params: Promise<{ id: string }> }>(async (user, request, { params }) => {
  const passcode = cleanText((await readJson(request)).passcode, 200);
  if (!passcode) throw new ApiProblem("wrong_passcode");
  await checkPasscode(user.id, passcode);
  if (!isCallTime()) throw new ApiProblem("closed");
  return Response.json(await dialCall(user.id, (await params).id));
});
