import { oneTapClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export const authClient = createAuthClient({ plugins: [oneTapClient({ clientId: googleClientId })] });
