"use client";
/**
 * Where Sophia is running (a browser, a Telegram Mini App or a Discord Activity) and the
 * few capabilities that differ between them: opening an external link and asking the
 * person to confirm something. Telegram and Discord block or ignore window.confirm and
 * do not expose an injected Solana wallet, so every surface uses these helpers instead.
 */
export type Host = "browser" | "telegram" | "discord";

type TelegramWebApp = {
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  ready?: () => void;
  expand?: () => void;
};
type DiscordSdk = {
  commands: { openExternalLink: (args: { url: string }) => Promise<unknown> };
};
declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
    TelegramWebviewProxy?: { postEvent: (type: string, data: string) => void };
    __sophiaDiscordSdk?: DiscordSdk;
  }
}

const HOST_KEY = "sophia-host";

export function rememberHost(host: Host) {
  try {
    sessionStorage.setItem(HOST_KEY, host);
  } catch {}
}

export function currentHost(): Host {
  if (typeof window === "undefined") return "browser";
  try {
    const stored = sessionStorage.getItem(HOST_KEY);
    if (stored === "telegram" || stored === "discord") return stored;
  } catch {}
  if (location.hash.includes("tgWebAppData") || window.TelegramWebviewProxy)
    return "telegram";
  if (location.search.includes("frame_id=")) return "discord";
  return "browser";
}

/** True on phones and tablets, where a wallet app can be opened on the same device. */
export function isHandheld() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/** Open a link outside the embedded app, so a wallet's universal link reaches the wallet. */
export async function openExternal(url: string) {
  const host = currentHost();
  if (host === "telegram") {
    const app = window.Telegram?.WebApp;
    if (app?.openLink) return app.openLink(url, { try_instant_view: false });
    const data = JSON.stringify({ url });
    if (window.TelegramWebviewProxy)
      return window.TelegramWebviewProxy.postEvent("web_app_open_link", data);
    if (window.parent !== window)
      return window.parent.postMessage(
        JSON.stringify({ eventType: "web_app_open_link", eventData: { url } }),
        "*",
      );
  }
  if (host === "discord" && window.__sophiaDiscordSdk) {
    await window.__sophiaDiscordSdk.commands.openExternalLink({ url });
    return;
  }
  // Never navigate this page away: it is waiting for the wallet's reply.
  window.open(url, "_blank", "noopener");
}

export type ConfirmRequest = {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
};
type Pending = ConfirmRequest & { resolve: (ok: boolean) => void };

/**
 * An in-app confirmation that works in every host. Rendered by <HostDialogs />;
 * falls back to window.confirm only if that component is not mounted.
 */
export function confirmDialog(request: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    const detail: Pending = { ...request, resolve };
    const event = new CustomEvent("sophia-confirm", {
      detail,
      cancelable: true,
    });
    const handled = !window.dispatchEvent(event);
    if (!handled) resolve(window.confirm(`${request.title}\n\n${request.body}`));
  });
}
