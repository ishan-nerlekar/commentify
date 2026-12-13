import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { getComment } from "@/lib/comments";
import { getItem } from "@/lib/spotify/cached";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(params: Promise<{ id: string }>) {
  const { id } = await params;
  await io();
  const c = UUID.test(id) ? await getComment(db, id) : null;
  if (!c) notFound();
  return { c, item: await getItem(c.targetType, c.targetId) };
}

export async function generateMetadata({ params }: PageProps<"/c/[id]">): Promise<Metadata> {
  const { c, item } = await load(params);
  return { title: { absolute: `@${c.handle} on ${item?.title ?? "a song"}` }, description: c.body.slice(0, 200) };
}

// Crawlers read this page's preview card; people are sent on to the thread.
export default function Page(props: PageProps<"/c/[id]">) {
  return (
    <Suspense fallback={null}>
      <Forward {...props} />
    </Suspense>
  );
}

async function Forward({ params }: PageProps<"/c/[id]">) {
  const { c } = await load(params);
  const href = `/${c.targetType}/${c.targetId}?c=${c.id}#c-${c.id}`;
  return (
    <main className="room forward">
      <meta httpEquiv="refresh" content={`0;url=${href}`} />
      <Link href={href} className="button">
        Open the comments
      </Link>
    </main>
  );
}
