import { redirect } from "next/navigation";
import { Suspense } from "react";
import { HandleForm } from "@/components/HandleForm";
import { SignInButton } from "@/components/SignIn";
import { suggestHandle } from "@/lib/comments";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export const metadata = { title: "Pick your handle" };

export default function Welcome(props: PageProps<"/welcome">) {
  return (
    <main className="room welcome">
      <Suspense fallback={null}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: PageProps<"/welcome">) {
  const raw = (await searchParams).next;
  const next = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return (
      <>
        <h1 className="home-title">Sign in to comment.</h1>
        <SignInButton />
      </>
    );
  const user = session.user as typeof session.user & { handle?: string | null };
  if (user.handle) redirect(next);
  return (
    <>
      <h1 className="home-title">Pick your handle.</h1>
      <p className="lede">It shows on every comment you post. Your Google name stays private, and you can&apos;t change the handle later.</p>
      <HandleForm suggestion={suggestHandle(user.name)} next={next} />
    </>
  );
}
