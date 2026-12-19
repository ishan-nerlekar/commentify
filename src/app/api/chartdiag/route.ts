import { fetchChart } from "@/lib/charts";

// shortcut: temporary diagnosis of the chart refresh, remove after
export async function GET() {
  const t = Date.now();
  const warns: string[] = [];
  const warn = console.warn;
  console.warn = (...a: unknown[]) => warns.push(a.map(String).join(" ").slice(0, 200));
  try {
    const items = await fetchChart("songs", 12);
    return Response.json({ ms: Date.now() - t, n: items.length, first: items.slice(0, 3), warns });
  } catch (e) {
    return Response.json({ ms: Date.now() - t, error: String(e), warns });
  } finally {
    console.warn = warn;
  }
}
