import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "Cuenote", template: "%s on Cuenote" },
  description: "Every song and album on Spotify, with a comment section.",
  // Large previews on X: the share card is the whole point of a posted link.
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#13121e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
