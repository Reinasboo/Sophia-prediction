"use client";
import { isHandheld } from "./host";

/**
 * Browser half of the wallet relay. It asks the server for a wallet link, shows the
 * approval prompt (rendered by <HostDialogs />), opens the wallet on this device or shows
 * a QR code for a phone, then polls until the wallet's encrypted reply has arrived.
 */
export type RelayProvider = "phantom" | "solflare";
export type RelayPromptState = {
  provider: RelayProvider;
  title: string;
  body: string;
  url: string;
  qr: string;
  handheld: boolean;
};
export type RelaySession = { id: string; provider: RelayProvider; address: string };

const SESSION_KEY = "sophia-wallet-relay";
export const PROVIDER_NAMES: Record<RelayProvider, string> = {
  phantom: "Phantom",
  solflare: "Solflare",
};

async function relay<T>(data: unknown): Promise<T> {
  const r = await fetch("/api/wallet/relay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error || "Wallet relay unavailable");
  return j as T;
}

function show(state: RelayPromptState | null) {
  dispatchEvent(new CustomEvent("sophia-wallet-relay", { detail: state }));
}

type Status = {
  status: "waiting" | "done" | "error";
  publicKey?: string;
  error?: string;
  result?: unknown;
};

/** Poll until the wallet replies, the person cancels, or ten minutes pass. */
function waitForWallet(id: string): Promise<Status> {
  return new Promise((resolve, reject) => {
    let stopped = false;
    const started = Date.now();
    const cancel = () => {
      stopped = true;
      removeEventListener("sophia-wallet-relay-cancel", cancel);
      reject(Error("Wallet request cancelled. Nothing was signed."));
    };
    addEventListener("sophia-wallet-relay-cancel", cancel);
    const tick = async () => {
      if (stopped) return;
      try {
        const s = await relay<Status>({ action: "status", id });
        if (s.status !== "waiting") {
          stopped = true;
          removeEventListener("sophia-wallet-relay-cancel", cancel);
          return s.status === "done" ? resolve(s) : reject(Error(s.error));
        }
      } catch (error) {
        stopped = true;
        removeEventListener("sophia-wallet-relay-cancel", cancel);
        return reject(error);
      }
      if (Date.now() - started > 10 * 60 * 1000) {
        stopped = true;
        removeEventListener("sophia-wallet-relay-cancel", cancel);
        return reject(Error("The wallet did not respond in time. Try again."));
      }
      setTimeout(tick, document.hidden ? 1500 : 1200);
    };
    setTimeout(tick, 1200);
  });
}

async function askWallet(
  provider: RelayProvider,
  link: { url: string; qr: string },
  title: string,
  body: string,
) {
  // Opened from the person's tap on "Open wallet" in the prompt: browsers and Mini Apps
  // block links opened without a gesture, and a blocked open must never navigate away.
  show({ provider, title, body, url: link.url, qr: link.qr, handheld: isHandheld() });
}

export function storedRelay(): RelaySession | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}
export function forgetRelay() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

/**
 * Connect a mobile wallet, then prove ownership by signing Sophia's one-time challenge.
 * `verify` runs the existing /api/wallet challenge-and-verify exchange.
 */
export async function connectRelayWallet(
  provider: RelayProvider,
  verify: (
    address: string,
    sign: (message: string) => Promise<Uint8Array>,
  ) => Promise<void>,
): Promise<RelaySession> {
  const name = PROVIDER_NAMES[provider];
  try {
    const start = await relay<{ id: string; url: string; qr: string }>({
      action: "start",
      provider,
    });
    await askWallet(
      provider,
      start,
      `Connect ${name}`,
      `Approve the connection in ${name}. Sophia only receives your public address.`,
    );
    const connected = await waitForWallet(start.id);
    const address = connected.publicKey!;
    await verify(address, async (message) => {
      const link = await relay<{ url: string; qr: string }>({
        action: "sign",
        id: start.id,
        step: "signMessage",
        bytes: Buffer.from(new TextEncoder().encode(message)).toString("base64"),
      });
      await askWallet(
        provider,
        link,
        "Verify your wallet",
        `Sign Sophia's one-time message in ${name}. It proves you own this wallet and cannot move funds.`,
      );
      const signed = await waitForWallet(start.id);
      return Uint8Array.from(signed.result as number[]);
    });
    const session = { id: start.id, provider, address };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  } finally {
    show(null);
  }
}

/** Ask the connected mobile wallet to sign one prepared transaction; returns base64 bytes. */
export async function signWithRelay(
  session: RelaySession,
  unsignedBase64: string,
  label: string,
): Promise<string> {
  const name = PROVIDER_NAMES[session.provider];
  try {
    const link = await relay<{ url: string; qr: string }>({
      action: "sign",
      id: session.id,
      step: "signTransaction",
      bytes: unsignedBase64,
    });
    await askWallet(
      session.provider,
      link,
      "Approve in your wallet",
      `${label}. Review the amount in ${name}, then approve. Sophia submits it only after checking it is unchanged.`,
    );
    const signed = await waitForWallet(session.id);
    return signed.result as string;
  } catch (error) {
    if (/expired|connect/i.test((error as Error).message)) forgetRelay();
    throw error;
  } finally {
    show(null);
  }
}
