"use client";
import { useEffect } from "react";
import { currentHost, rememberHost } from "@/lib/host";

/** Telegram's Mini App script gives openLink, which hands wallet links to the phone's OS. */
function loadTelegramScript() {
  if (document.getElementById("telegram-web-app")) return;
  const script = document.createElement("script");
  script.id = "telegram-web-app";
  script.src = "https://telegram.org/js/telegram-web-app.js";
  script.async = true;
  script.onload = () => {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  };
  document.head.appendChild(script);
}

export function PlatformLaunch() {
  useEffect(() => {
    const params = new URLSearchParams(location.hash.replace(/^#/, ""));
    const initData = params.get("tgWebAppData");
    if (initData) rememberHost("telegram");
    if (currentHost() === "telegram") loadTelegramScript();
    if (initData)
      fetch("/api/platform/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
      })
        .then((r) => {
          if (r.ok) {
            const start =
              params.get("tgWebAppStartParam") ||
              new URLSearchParams(initData).get("start_param");
            location.replace(
              start && /^[a-f0-9]{36}$/.test(start)
                ? `/?invite=${start}`
                : location.pathname + location.search,
            );
          } else throw Error("Telegram authentication failed");
        })
        .catch(() => dispatchEvent(new Event("sophia-platform-error")));
    if (
      location.search.includes("frame_id=") &&
      process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID
    ) {
      import("@discord/embedded-app-sdk")
        .then(async ({ DiscordSDK }) => {
          const sdk = new DiscordSDK(
            process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID!,
          );
          rememberHost("discord");
          window.__sophiaDiscordSdk = sdk;
          await sdk.ready();
          const handshake = await fetch("/api/platform/discord/state", {
            method: "POST",
          });
          if (!handshake.ok)
            throw Error("Could not start Discord authentication");
          const { state, challenge } = await handshake.json();
          const { code } = await sdk.commands.authorize({
            client_id: process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID!,
            response_type: "code",
            state,
            code_challenge: challenge,
            code_challenge_method: "S256",
            prompt: "none",
            scope: ["identify"],
          });
          const response = await fetch("/api/platform/discord/token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code, state }),
          });
          if (!response.ok) throw Error("Discord authentication failed");
          const { access_token } = await response.json();
          await sdk.commands.authenticate({ access_token });
          dispatchEvent(new Event("sophia-platform-ready"));
        })
        .catch(() => dispatchEvent(new Event("sophia-platform-error")));
    }
  }, []);
  return null;
}
