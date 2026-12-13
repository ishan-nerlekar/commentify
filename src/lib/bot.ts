import { checkBotId } from "botid/server";

/** Vercel BotID verdict. Outside Vercel (local runs, tests) there's no verdict to get, so nothing is blocked. */
export async function isBot(): Promise<boolean> {
  if (!process.env.VERCEL) return false;
  const { isBot, isVerifiedBot } = await checkBotId();
  return isBot && !isVerifiedBot;
}
