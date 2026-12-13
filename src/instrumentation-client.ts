import { initBotId } from "botid/client/core";

// Every POST: guest sign-up (/api/auth/sign-in/anonymous) and the server actions on any page.
initBotId({ protect: [{ path: "/*", method: "POST" }] });
