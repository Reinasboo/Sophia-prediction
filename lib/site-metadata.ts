import type { Metadata } from "next";
import { BRAND } from "./brand";

export function siteOrigin() {
  const configured = new URL(process.env.APP_URL || "http://127.0.0.1:3000");
  if (
    !["http:", "https:"].includes(configured.protocol) ||
    configured.username ||
    configured.password
  )
    throw Error(
      "APP_URL must be the public HTTP(S) site URL without credentials",
    );
  return new URL(configured.origin);
}
export const SOCIAL_IMAGE = "/brand/social/sophia-open-graph.png";
const imageAlt =
  "The Sophia split-S logo and wordmark with the line “Conviction, on record.”";
export function pageMetadata(
  path = "/",
  title = "Sophia — One event. Multiple connected markets.",
  description = "Trade what happens, who responds, what moves and what happens together: connected USDC prediction markets on Solana, powered by the PREDICT pm-AMM.",
  privatePage = false,
): Metadata {
  const origin = siteOrigin(),
    image = new URL(SOCIAL_IMAGE, origin),
    square = new URL("/brand/social/sophia-square.png", origin),
    canonical = new URL(path, origin);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "Sophia",
      locale: "en_US",
      url: canonical,
      images: [
        {
          url: image,
          ...(image.protocol === "https:" ? { secureUrl: image } : {}),
          type: "image/png",
          width: 1200,
          height: 630,
          alt: imageAlt,
        },
        {
          url: square,
          type: "image/png",
          width: 1080,
          height: 1080,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
    ...(privatePage ? { robots: { index: false, follow: false } } : {}),
  };
}
const routes: Record<string, [string, string]> = {
  "/networks": [
    "Connected market networks",
    "One event. Trade event outcomes, actor responses, asset consequences and defined combinations across a connected USDC market network.",
  ],
  "/my-arenas": ["My arenas", "Your independent forecasts and saved arenas."],
  "/paths": [
    "Path explorer",
    "Explore catalysts, alternative scenarios and consequences with your circle.",
  ],
  "/sophia": [
    "Sophia rounds",
    "Forecast the consequence separately from the original event.",
  ],
  "/leaderboard": [
    "Forecasting leaderboard",
    "Compare forecasting quality, Brier scores and resolved sample sizes.",
  ],
  "/activity": [
    "Inside the arena",
    "Follow the latest activity across your forecasting circles.",
  ],
  "/groups": [
    "Find your circle",
    "Build a collective forecasting record with independent minds.",
  ],
  "/battles": [
    "Group battles",
    "Compare the original convictions of two independent collectives.",
  ],
  "/leagues": [
    "Seasons and leagues",
    "Build a forecasting record across a complete season.",
  ],
  "/radar": [
    "Event radar",
    "Find upcoming events and make room for an independent point of view.",
  ],
  "/profile": [
    "Prediction DNA",
    "Your forecasting record, original convictions and separate outcome scores.",
  ],
  "/integrations": [
    "How Sophia works",
    "The systems behind independent forecasts, collective conviction and consequence rounds.",
  ],
};
export function routeMetadata(path: string) {
  if (path.startsWith("/invite/"))
    return pageMetadata(
      path,
      "You’re invited | Sophia",
      "Join a Sophia arena to make predictions with your group.",
      true,
    );
  if (path.startsWith("/arena/"))
    return pageMetadata(
      path,
      "Forecast arena | Sophia",
      "An independent forecasting arena. Open Sophia to view the room and participate with your circle.",
      true,
    );
  const record = routes[path];
  return pageMetadata(
    path,
    record ? `${record[0]} | Sophia` : undefined,
    record?.[1],
    ["/profile", "/my-arenas", "/transactions"].includes(path),
  );
}
