import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cuenote",
    short_name: "Cuenote",
    description: "Every song and album on Spotify, with a comment section.",
    start_url: "/",
    display: "standalone",
    background_color: "#d8d4cc",
    theme_color: "#d8d4cc",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
    // Android: once installed, "Cuenote" appears in Spotify's share menu.
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
}
