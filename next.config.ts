import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: [
    "@pm-amm/sdk",
    "@anchor-lang/core",
    "@solana/web3.js",
  ],
  poweredByHeader: false,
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
