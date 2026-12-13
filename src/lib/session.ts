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
  if (!s) return null;
  const u = s.user as typeof s.user & { handle?: string | null };
  return { id: u.id, email: u.email, handle: u.handle ?? null, image: u.image ?? null, isAdmin: adminEmails().includes(u.email.toLowerCase()) };
}
