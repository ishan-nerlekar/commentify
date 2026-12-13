import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite loads its WebAssembly from its own folder at runtime; bundling breaks that.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Spotify links sometimes carry a locale prefix; drop it so the domain swap still lands.
  async redirects() {
    return [{ source: "/intl-:lang/:type(track|album)/:id", destination: "/:type/:id", permanent: true }];
  },
};

export default nextConfig;
