import { refreshStaleCharts } from "@/lib/charts";

// Fetching ten stores' charts and matching them on Spotify takes a while.
export const maxDuration = 120;

/** Refreshes stale charts. Called by <ChartRefresh />; does nothing when the charts are fresh or another refresh is running. */
export async function POST() {
  await refreshStaleCharts();
  return new Response(null, { status: 204 });
}
