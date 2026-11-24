import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    resolveAlias: {
      // tw-animate-css only exports a "style" condition; alias it to the real file
      "tw-animate-css": path.resolve(
        "./node_modules/tw-animate-css/dist/tw-animate.css"
      ),
      // shadcn/tailwind.css → installed shadcn package
      "shadcn/tailwind.css": path.resolve(
        "./node_modules/shadcn/dist/tailwind.css"
      ),
    },
  },
};

export default nextConfig;
