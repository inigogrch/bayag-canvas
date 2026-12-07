import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // No "N" development badge in the corner (it shows only in development anyway; errors still appear).
  devIndicators: false,
};

export default nextConfig;
