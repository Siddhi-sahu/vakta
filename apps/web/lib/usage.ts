import "server-only";
import { getDb } from "./db";
import { ApiProblem } from "./problem";
import { DAILY_LIMITS, indianDay, SHARED_LIMITS, type LimitedAction } from "./limits";

/** Counts one use. Returns false when today's limit is reached. */
export async function take(userId: string, kind: LimitedAction): Promise<boolean> {
  // One statement, so two requests at the same moment can't both take the last use.
  const taken = await getDb().$executeRaw`
    INSERT INTO "usage" ("userId", "day", "kind", "count") VALUES (${userId}, ${indianDay()}, ${kind}, 1)
    ON CONFLICT ("userId", "day", "kind") DO UPDATE SET "count" = "usage"."count" + 1
    WHERE "usage"."count" < ${DAILY_LIMITS[kind]}`;
  return taken > 0;
}

export async function giveBack(userId: string, kind: LimitedAction): Promise<void> {
  await getDb().usage.updateMany({ where: { userId, day: indianDay(), kind, count: { gt: 0 } }, data: { count: { decrement: 1 } } }).catch(() => {});
}

/** Counts one use, then does the work. Gives the use back if the work fails. */
export async function withinLimit<T>(userId: string, kind: LimitedAction, work: () => Promise<T>): Promise<T> {
  if (!(await take(userId, kind))) throw new ApiProblem("limit");
  try {
    return await work();
  } catch (error) {
    await giveBack(userId, kind);
    throw error;
  }
}

/** Like `take`, but counted for everyone together. */
export async function takeShared(kind: keyof typeof SHARED_LIMITS): Promise<boolean> {
  const taken = await getDb().$executeRaw`
    INSERT INTO "shared_usage" ("day", "kind", "count") VALUES (${indianDay()}, ${kind}, 1)
    ON CONFLICT ("day", "kind") DO UPDATE SET "count" = "shared_usage"."count" + 1
    WHERE "shared_usage"."count" < ${SHARED_LIMITS[kind]}`;
  return taken > 0;
}

export async function giveBackShared(kind: keyof typeof SHARED_LIMITS): Promise<void> {
  await getDb().sharedUsage.updateMany({ where: { day: indianDay(), kind, count: { gt: 0 } }, data: { count: { decrement: 1 } } }).catch(() => {});
}
