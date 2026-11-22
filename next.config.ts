import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only badge sat on top of the sidebar's "Sign out" button.
  devIndicators: false,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async headers() {
    // Hashed build assets are safe to cache forever, but in `next dev` the CSS
    // keeps one filename while its content changes: an "immutable" header there
    // makes the browser keep a stale stylesheet. So only send it in production.
    const isProd = process.env.NODE_ENV === "production";
    return [
      ...(isProd
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
      {
        source: "/(.*)\\.(png|jpg|jpeg|svg|ico|webp|avif|mp3)",
        headers: [
          {
            key: "Cache-Control",
            value: isProd ? "public, max-age=604800" : "no-cache",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
