import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { Transport } from "@/components/Transport";

// Self-hosted and preloaded with the page, so the opening's dot-matrix word never flashes in a fallback font.
const sans = localFont({ src: "../../node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2", weight: "100 900", variable: "--font-sans" });
const dot = localFont({ src: "../../node_modules/@fontsource-variable/doto/files/doto-latin-wght-normal.woff2", weight: "100 900", variable: "--font-dot" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "Cuenote", template: "%s on Cuenote" },
  description: "Every song has a second that gets you. Mark yours, read what others felt at every second, and meet the stranger whose ears match yours.",
  // Large previews on X: the share card is the whole point of a posted link.
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#d8d4cc" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${dot.variable}`}>
      <body>
        {children}
        <Suspense fallback={null}>
          <Transport />
        </Suspense>
      </body>
    </html>
  );
}
