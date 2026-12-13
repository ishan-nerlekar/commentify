import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";
import { mergeGuest } from "./accounts";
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
    // Picked on first comment (guests) or /welcome (Google), never sent at sign-up.
    additionalFields: { handle: { type: "string", required: false, input: false } },
  },
  plugins: [
    // Guests: an account on first action, no sign-in screen. Signing in with Google later keeps everything.
    anonymous({ onLinkAccount: ({ anonymousUser, newUser }) => mergeGuest(db, anonymousUser.user.id, newUser.user.id) }),
    nextCookies(),
  ],
});
