import { initBotId } from "botid/client/core";

// Only guest sign-up is checked: every write needs a session, and writes are rate-limited per account.
// shortcut: protecting every POST made all server actions wait on the challenge; add routes here one at a time.
initBotId({ protect: [{ path: "/api/auth/sign-in/anonymous", method: "POST" }] });
