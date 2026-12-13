import { headers } from "next/headers";
import { auth } from "./auth";

export type Viewer = { id: string; email: string; handle: string | null; image: string | null; isAdmin: boolean };

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export async function getViewer(): Promise<Viewer | null> {
  const s = await auth.api.getSession({ headers: await headers() });
  const u = s?.user as (NonNullable<typeof s>["user"] & { handle?: string | null; isAnonymous?: boolean | null }) | undefined;
  // Guest accounts are retired: an old guest cookie reads as signed out.
  if (!u || u.isAnonymous) return null;
  return {
    id: u.id,
    email: u.email,
    handle: u.handle ?? null,
    image: u.image ?? null,
    isAdmin: adminEmails().includes(u.email.toLowerCase()),
  };
}
