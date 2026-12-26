import type { NextConfig } from "next";

// Every page depends on who is signed in, so Cache Components stays off.
const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
