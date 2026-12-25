import "server-only";
import {
  lastFour, planCall, practiceCall,
  type CallPlan, type CallRecord, type CallReport, type CallRequest, type PlanInput, type PreparedCall, type PublicRequest, type Scenario, type TranscriptLine,
} from "@vakta/core";
import type { Call, Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import { oldestDraft, oldestKept } from "./limits";
import { ApiProblem } from "./problem";
import { getSarvam } from "./sarvam";
import { decrypt, encrypt } from "./secret-text";
import { settings } from "./settings";

const UNFINISHED = ["planned", "running"];
const json = (value: unknown) => value as Prisma.InputJsonValue;
const phoneKey = () => settings("PHONE_ENCRYPTION_KEY").PHONE_ENCRYPTION_KEY;

const finished = (userId: string) => ({ userId, status: { notIn: UNFINISHED }, createdAt: { gte: oldestKept() } });

function toRecord(call: Call): CallRecord {
  return {
    id: call.id, createdAt: call.createdAt.toISOString(), phoneLast4: call.phoneLast4,
    status: call.status as CallRecord["status"],
    request: call.request as unknown as PublicRequest,
    report: call.report as unknown as CallReport | null,
    lines: call.lines as unknown as TranscriptLine[],
  };
}

async function deleteOld() {
  await getDb().call.deleteMany({
    where: { OR: [{ createdAt: { lt: oldestKept() } }, { status: { in: UNFINISHED }, createdAt: { lt: oldestDraft() } }] },
  });
}

/** Fills in what a follow-up takes from the earlier call. The browser never sends the approved terms itself. */
async function toRequest(userId: string, input: PlanInput): Promise<CallRequest> {
  const { fromCallId, ...rest } = input;
  const request: CallRequest = { ...rest, approved: null, route: "phone" };
  if (!fromCallId) return request;
  const earlier = await getDb().call.findFirst({ where: { ...finished(userId), id: fromCallId } });
  if (!earlier) throw new ApiProblem("not_found");
  request.phoneNumber ??= decrypt(earlier.phone, phoneKey(), userId);
  if (request.callType === "confirm") {
    request.approved = toRecord(earlier).report?.offer ?? null;
    if (!request.approved) throw new ApiProblem("invalid");
  }
  return request;
}

/** Plans a call and saves it. Nothing is dialled until `makeCall` gets its id. */
export async function prepareCall(userId: string, input: PlanInput): Promise<PreparedCall> {
  const request = await toRequest(userId, input);
  const plan = await planCall(getSarvam(), request);
  const { phoneNumber, ...saved } = request;
  if (!phoneNumber) throw new ApiProblem("invalid");
  const phoneLast4 = lastFour(phoneNumber);
  if (!plan.clear) return { id: "", request: saved, phoneLast4, plan };
  const { id } = await getDb().call.create({
    data: { userId, status: "planned", request: json(saved), phone: encrypt(phoneNumber, phoneKey(), userId), phoneLast4, plan: json(plan) },
    select: { id: true },
  });
  return { id, request: saved, phoneLast4, plan };
}

export async function makePracticeCall(userId: string, id: string, scenario: Scenario): Promise<CallRecord> {
  const db = getDb();
  // Only one request can move a plan from planned to running, so approving twice can't call twice.
  const claimed = await db.call.updateMany({ where: { id, userId, status: "planned", createdAt: { gte: oldestDraft() } }, data: { status: "running" } });
  if (claimed.count === 0) {
    throw new ApiProblem((await db.call.count({ where: { id, userId } })) ? "already_used" : "not_found");
  }
  try {
    const call = await db.call.findUniqueOrThrow({ where: { id } });
    const request: CallRequest = { ...(call.request as unknown as PublicRequest), phoneNumber: null };
    const result = await practiceCall(getSarvam(), request, call.plan as unknown as CallPlan, scenario);
    const saved = await db.call.update({
      where: { id },
      data: { status: result.status, lines: json(result.lines), ...(result.report && { report: json(result.report) }) },
    });
    await deleteOld().catch(() => {});
    return toRecord(saved);
  } catch (error) {
    // Safe only because this is practice. A real call must never go back to planned.
    await db.call.updateMany({ where: { id, status: "running" }, data: { status: "planned" } }).catch(() => {});
    throw error;
  }
}

export async function listCalls(userId: string): Promise<CallRecord[]> {
  await deleteOld().catch(() => {});
  return (await getDb().call.findMany({ where: finished(userId), orderBy: { createdAt: "desc" }, take: 100 })).map(toRecord);
}

export async function findCall(userId: string, id: string): Promise<CallRecord> {
  const call = await getDb().call.findFirst({ where: { ...finished(userId), id } });
  if (!call) throw new ApiProblem("not_found");
  return toRecord(call);
}

export async function removeCall(userId: string, id: string): Promise<void> {
  const { count } = await getDb().call.deleteMany({ where: { ...finished(userId), id } });
  if (count === 0) throw new ApiProblem("not_found");
}
