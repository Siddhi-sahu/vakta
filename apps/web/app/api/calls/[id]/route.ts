import { findCall, removeCall } from "@/lib/call-store";
import { refreshCall } from "@/lib/real-call";
import { privateRoute } from "@/lib/route";

/** Finding a real call can also mean writing its report. */
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

export const GET = privateRoute<Context>(async (user, _request, { params }) => Response.json(await refreshCall(await findCall(user.id, (await params).id))));

export const DELETE = privateRoute<Context>(async (user, _request, { params }) => {
  await removeCall(user.id, (await params).id);
  return new Response(null, { status: 204 });
});
