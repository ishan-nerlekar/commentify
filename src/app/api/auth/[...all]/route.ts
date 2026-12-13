import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { isBot } from "@/lib/bot";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(req: Request) {
  // Guest accounts are free to make, so scripts making them in bulk are turned away.
  if (new URL(req.url).pathname.endsWith("/sign-in/anonymous") && (await isBot())) {
    return Response.json({ message: "Couldn't start a guest session." }, { status: 403 });
  }
  return handler.POST(req);
}
