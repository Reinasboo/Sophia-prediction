import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: [
    "@pm-amm/sdk",
    "@anchor-lang/core",
    "@solana/web3.js",
  ],
  poweredByHeader: false,
  // The bet-card image route reads these at runtime; bundle them into its function.
  outputFileTracingIncludes: {
    "/api/card/[id]": [
      "./public/fonts/manrope-600.ttf",
      "./public/fonts/dm-sans-400.ttf",
      "./public/brand/logos/sophia-symbol-signal.svg",
    ],
  },
  webpack(config, { isServer }) {
    if (!isServer)
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        os: false,
        path: false,
      };
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default config;
