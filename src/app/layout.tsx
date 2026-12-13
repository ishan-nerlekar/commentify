import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource-variable/doto";
import "@fontsource-variable/inter-tight";
import "./globals.css";
import { Transport } from "@/components/Transport";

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
