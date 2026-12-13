import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { oneTap } from "better-auth/plugins";
import { db } from "./db";
import * as schema from "./db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  user: {
    // Picked on /welcome after the first sign-in, never sent at sign-up.
    additionalFields: { handle: { type: "string", required: false, input: false } },
  },
  plugins: [
    // Google's one-tap prompt for signed-out visitors (same Google client as the redirect sign-in).
    oneTap(),
    nextCookies(),
  ],
});
