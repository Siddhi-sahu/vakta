import "server-only";
import { agentVariables, finishCall, isId, isRunning, LANGUAGES, nameLanguages, readProgress, tidyLines, type CallPlan, type CallRecord, type PublicRequest } from "@vakta/core";
import { createCaller, type Caller } from "@vakta/sarvam";
import type { Call } from "@/generated/prisma/client";
import { json, phoneKey, toRecord } from "./call-store";
import { getDb } from "./db";
import { oldestDraft } from "./limits";
import { ApiProblem } from "./problem";
import { getSarvam } from "./sarvam";
import { decrypt } from "./secret-text";
import { settings } from "./settings";
import { giveBack, giveBackShared, take, takeShared } from "./usage";

function getCaller(): Caller {
  const set = settings(
    "SARVAM_AGENT_API_KEY", "SARVAM_ORG_ID", "SARVAM_WORKSPACE_ID", "SARVAM_APP_ID", "SARVAM_APP_VERSION", "SARVAM_CONNECTION_ID", "SARVAM_AGENT_PHONE",
  );
  const appVersion = Number(set.SARVAM_APP_VERSION);
  if (!Number.isInteger(appVersion) || appVersion < 1) throw new Error("Missing settings: SARVAM_APP_VERSION must be a whole number.");
  return createCaller({
    apiKey: set.SARVAM_AGENT_API_KEY, orgId: set.SARVAM_ORG_ID, workspaceId: set.SARVAM_WORKSPACE_ID, appId: set.SARVAM_APP_ID,
    appVersion, connectionId: set.SARVAM_CONNECTION_ID, agentPhone: set.SARVAM_AGENT_PHONE,
  });
}

/** One call uses up one for the person and one for everyone. */
async function takeCall(userId: string) {
  if (!(await take(userId, "phone_call"))) throw new ApiProblem("limit");
  try {
    if (!(await takeShared("phone_call"))) throw new ApiProblem("all_used");
  } catch (error) {
    await giveBack(userId, "phone_call");
    throw error;
  }
}

const giveBackCall = (userId: string) => Promise.all([giveBack(userId, "phone_call"), giveBackShared("phone_call")]);

/** Rings the person, once. The plan leaves `planned` before anything is sent, and never goes back. */
export async function dialCall(userId: string, id: string): Promise<CallRecord> {
  if (!isId(id)) throw new ApiProblem("not_found");
  const db = getDb();
  // Everything that can fail safely comes before the claim.
  const caller = getCaller();
  const call = await db.call.findFirst({ where: { id, userId } });
  if (!call) throw new ApiProblem("not_found");
  if (call.practiceOnly) throw new ApiProblem("invalid");
  const phoneNumber = decrypt(call.phone, phoneKey(), userId);
  const request = call.request as unknown as PublicRequest;
  const plan = call.plan as unknown as CallPlan;

  await takeCall(userId);
  const startedAt = new Date();
  let claimed = 0;
  try {
    ({ count: claimed } = await db.call.updateMany({
      where: { id, userId, status: "planned", practiceOnly: false, createdAt: { gte: oldestDraft() } },
      data: { status: "ringing", real: true, startedAt },
    }));
  } finally {
    if (claimed === 0) await giveBackCall(userId);
  }
  if (claimed === 0) throw new ApiProblem("already_used");

  const placed = await caller.placeCall({
    phoneNumber, openingLine: plan.openingLine, startLanguage: LANGUAGES[request.callLanguage].name, variables: agentVariables(request, plan),
  });
  if (placed.result === "refused") {
    console.error("Sarvam refused a call:", placed.status);
    await giveBackCall(userId);
    return toRecord(await db.call.update({ where: { id }, data: { status: "failed" } }));
  }
  const now = { ...call, status: "ringing", real: true, startedAt };
  if (placed.result === "unsure") return toRecord(now);
  // If saving this fails, the call is still found later by its number and time.
  await db.call.update({ where: { id }, data: { attemptId: placed.attemptId } }).catch(() => console.error("Couldn't save a call's attempt ID"));
  return toRecord(now);
}

/** Longer than a check can take, so a check that crashed doesn't block the call for ever. */
const CHECK_TIME = 90_000;

/** Looks up a call in progress. Once it is over, writes and saves the report. */
export async function refreshCall(call: Call): Promise<CallRecord> {
  if (!isRunning(call.status as CallRecord["status"]) || !call.startedAt) return toRecord(call);
  const db = getDb();
  const checkedAt = new Date();
  // Only one request checks at a time, so two open tabs can't write two reports.
  const mine = { id: call.id, status: "ringing", checkedAt };
  const claimed = await db.call.updateMany({
    where: { id: call.id, status: "ringing", OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(checkedAt.getTime() - CHECK_TIME) } }] },
    data: { checkedAt },
  });
  if (claimed.count === 0) return toRecord((await db.call.findUnique({ where: { id: call.id } })) ?? call);
  try {
    const caller = getCaller();
    const attempt = await caller.findAttempt({ attemptId: call.attemptId, phoneNumber: decrypt(call.phone, phoneKey(), call.userId), since: call.startedAt });
    if (attempt && !call.attemptId) await db.call.update({ where: { id: call.id }, data: { attemptId: attempt.attemptId } });

    const over = attempt?.connection === "connected" && attempt.endedAt && attempt.interactionId;
    const lines = over ? nameLanguages(tidyLines(await caller.getTranscript(attempt.interactionId!))) : [];
    const status = readProgress(attempt, lines.length, call.startedAt);
    if (isRunning(status)) return { ...toRecord(call), status };

    const spoke = status === "ended" && lines.some((line) => line.who === "contact");
    const result = status === "ended"
      ? await finishCall(getSarvam(), call.request as unknown as PublicRequest, lines.map(({ who, text, language }) => ({ who, text, language })), spoke)
      : { report: null, lines: [] };
    // A report can fail when Sarvam is busy. Try again on the next check, for a few minutes.
    if (spoke && !result.report && attempt?.endedAt && Date.now() - attempt.endedAt.getTime() < 3 * 60_000) return { ...toRecord(call), status: "connected" };

    await db.call.updateMany({ where: mine, data: { status, lines: json(result.lines), ...(result.report && { report: json(result.report) }) } });
    return toRecord((await db.call.findUnique({ where: { id: call.id } })) ?? call);
  } finally {
    await db.call.updateMany({ where: { id: call.id, checkedAt }, data: { checkedAt: null } }).catch(() => {});
  }
}
