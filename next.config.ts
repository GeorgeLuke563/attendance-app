import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Attendance data changes constantly, so every page renders fresh from the
  // database on each request instead of using Cache Components.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
