import { anonymousClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [anonymousClient()] });

/** Makes sure the visitor has an account (a guest one if needed) before they act. */
export async function ensureGuest() {
  const { data } = await authClient.getSession();
  if (!data) await authClient.signIn.anonymous();
}
