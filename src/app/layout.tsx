import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/host-grotesk";
import "./globals.css";
import { Transport } from "@/components/Transport";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "Cuenote", template: "%s on Cuenote" },
  description: "Every song has a second that gets you. Mark yours, read what others felt at every second, and meet the stranger whose ears match yours.",
  // Large previews on X: the share card is the whole point of a posted link.
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#15121a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense fallback={null}>
          <Transport />
        </Suspense>
      </body>
    </html>
  );
}
