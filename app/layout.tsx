import type { Metadata } from "next";
import "./globals.css";
import "./premium.css";
import "./refine.css";
import { PlatformLaunch } from "@/components/platform-launch";
import { HostDialogs } from "@/components/host-dialogs";
import { BRAND } from "@/lib/brand";
import { pageMetadata, siteOrigin } from "@/lib/site-metadata";
export const viewport = { themeColor: BRAND.colors.graphite };
export const metadata: Metadata = {
  ...pageMetadata(),
  metadataBase: siteOrigin(),
  title: "Sophia — One event. Multiple connected markets.",
  description:
    "Trade what happens, who responds, what moves and what happens together: connected USDC prediction markets on Solana, powered by the PREDICT pm-AMM.",
  manifest: "/brand/site.webmanifest",
  applicationName: "Sophia",
  icons: {
    icon: [
      { url: "/icon.svg?v=sophia-1", type: "image/svg+xml" },
      {
        url: "/brand/icons/sophia-icon-32.png?v=sophia-1",
        type: "image/png",
        sizes: "32x32",
      },
    ],
    shortcut: "/favicon.ico?v=sophia-1",
    apple: {
      url: "/apple-icon.png?v=sophia-1",
      sizes: "180x180",
      type: "image/png",
    },
  },
  appleWebApp: { capable: true, title: "Sophia", statusBarStyle: "default" },
  other: {
    "msapplication-TileColor": BRAND.colors.graphite,
    "msapplication-TileImage": "/brand/icons/sophia-icon-192.png",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PlatformLaunch />
        {children}
        <HostDialogs />
      </body>
    </html>
  );
}
