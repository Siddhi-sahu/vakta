import "server-only";
import { getDb } from "./db";
import { ApiProblem } from "./problem";
import { DAILY_LIMITS, indianDay, type LimitedAction } from "./limits";

/** Counts one use, then does the work. Gives the use back if the work fails. */
export async function withinLimit<T>(userId: string, kind: LimitedAction, work: () => Promise<T>): Promise<T> {
  const db = getDb();
  const day = indianDay();
  // One statement, so two requests at the same moment can't both take the last use.
  const taken = await db.$executeRaw`
    INSERT INTO "usage" ("userId", "day", "kind", "count") VALUES (${userId}, ${day}, ${kind}, 1)
    ON CONFLICT ("userId", "day", "kind") DO UPDATE SET "count" = "usage"."count" + 1
    WHERE "usage"."count" < ${DAILY_LIMITS[kind]}`;
  if (taken === 0) throw new ApiProblem("limit");
  try {
    return await work();
  } catch (error) {
    await db.usage.updateMany({ where: { userId, day, kind, count: { gt: 0 } }, data: { count: { decrement: 1 } } }).catch(() => {});
    throw error;
  }
}
