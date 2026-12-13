import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Commentify",
    short_name: "Commentify",
    description: "Every song and album on Spotify, with a comment section.",
    start_url: "/",
    display: "standalone",
    background_color: "#13121e",
    theme_color: "#13121e",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
    // Android: once installed, "Commentify" appears in Spotify's share menu.
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
