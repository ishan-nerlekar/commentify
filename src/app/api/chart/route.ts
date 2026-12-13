import { topChart } from "@/lib/charts";

// shortcut: temporary check of the live charts, remove once the deck fills
export async function GET(req: Request) {
  const kind = new URL(req.url).searchParams.get("kind") === "albums" ? "albums" : "songs";
  return Response.json(await topChart(kind, 4));
}
