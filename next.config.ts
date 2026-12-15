import type { NextConfig } from "next";

const isStaticExport = process.env.STATIC_EXPORT === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(isStaticExport
    ? {
        output: "export" as const,
        trailingSlash: true,
        ...(basePath ? { basePath } : {}),
        images: {
          loader: "custom" as const,
          loaderFile: "./src/lib/static-image-loader.ts",
        },
      }
    : {
        images: {
          formats: ["image/avif", "image/webp"],
          localPatterns: [{ pathname: "/images/**" }, { pathname: "/api/uploads/**" }],
        },
      }),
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
