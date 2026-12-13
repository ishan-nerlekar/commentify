import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hookline",
    short_name: "Hookline",
    description: "Every song and album on Spotify, with a comment section.",
    start_url: "/",
    display: "standalone",
    background_color: "#13121e",
    theme_color: "#13121e",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
    // Android: once installed, "Hookline" appears in Spotify's share menu.
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
