import { findCall, removeCall } from "@/lib/call-store";
import { privateRoute } from "@/lib/route";

type Context = { params: Promise<{ id: string }> };

export const GET = privateRoute<Context>(async (user, _request, { params }) => Response.json(await findCall(user.id, (await params).id)));

export const DELETE = privateRoute<Context>(async (user, _request, { params }) => {
  await removeCall(user.id, (await params).id);
  return new Response(null, { status: 204 });
});
