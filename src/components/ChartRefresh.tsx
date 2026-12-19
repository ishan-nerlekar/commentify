"use client";

import { useEffect } from "react";

/** Rendered when the stored charts are stale: asks the server to refresh them, without waiting for the answer. */
export function ChartRefresh() {
  useEffect(() => {
    fetch("/api/charts", { method: "POST", keepalive: true }).catch(() => {});
  }, []);
  return null;
}
