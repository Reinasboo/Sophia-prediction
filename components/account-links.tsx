"use client";
import { useEffect, useState } from "react";
import { Link, Copy, RefreshCw, ShieldCheck } from "lucide-react";
type Request = {
  token_hash: string;
  platform: string;
  external_name: string | null;
  expires: number;
  confirmed: number;
};
export function AccountLinks() {
  const [records, setRecords] = useState<{
      requests: Request[];
      accounts: { platform: string; externalId: string }[];
    }>({ requests: [], accounts: [] }),
    [code, setCode] = useState<{
      code: string;
      expires: number;
      platform: string;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function load() {
    const r = await fetch("/api/platform/links");
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    setRecords(j);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function action(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/platform/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (data.action === "prepare") setCode(j);
      await load();
      dispatchEvent(new Event("sophia-platform-ready"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel account-links">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">ONE IDENTITY. EVERY CIRCLE.</div>
          <h2>Your connected accounts.</h2>
        </div>
        <ShieldCheck size={25} />
      </div>
      <p className="muted">
        Link Telegram and Discord explicitly. First verify the platform account,
        then approve it here. Original predictions are preserved.
      </p>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <div className="linked-account-list">
        {records.accounts.length ? (
          records.accounts.map((a) => (
            <div className="data-row" key={a.platform + a.externalId}>
              <span>{a.platform}</span>
              <strong>Verified · ending {a.externalId}</strong>
            </div>
          ))
        ) : (
          <p className="fine-print">
            No social account is linked to this profile yet.
          </p>
        )}
      </div>
      <div className="protocol-buttons">
        {(["telegram", "discord"] as const).map((platform) => (
          <button
            className="button secondary"
            key={platform}
            disabled={busy}
            onClick={() => action({ action: "prepare", platform })}
          >
            <Link size={14} />
            Link {platform === "telegram" ? "Telegram" : "Discord"}
          </button>
        ))}
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => load().catch((e) => setError(e.message))}
        >
          <RefreshCw size={14} />
          Refresh verification
        </button>
      </div>
      {code && (
        <div className="link-code">
          <h3>Verify your {code.platform} account.</h3>
          <p>
            Send this command{" "}
            {code.platform === "telegram"
              ? "directly to @Sophiapredbot"
              : "to the registered Sophia Discord app"}{" "}
            before {new Date(Number(code.expires)).toLocaleTimeString()}.
          </p>
          <code>
            {code.platform === "telegram" ? "/link" : "/prediction link"}{" "}
            {code.code}
          </code>
          <button
            className="text-link"
            onClick={() =>
              navigator.clipboard
                .writeText(
                  `${code.platform === "telegram" ? "/link" : "/prediction link"} ${code.code}`,
                )
                .catch(() => setError("Clipboard unavailable"))
            }
          >
            <Copy size={13} />
            Copy command
          </button>
          <p className="fine-print">
            Keep the code private. It expires after 10 minutes and cannot be
            rebound to a different account.
          </p>
        </div>
      )}
      {records.requests
        .filter((r) => r.external_name && !r.confirmed)
        .map((r) => (
          <div className="link-request" key={r.token_hash}>
            <h3>
              {r.external_name} · {r.platform}
            </h3>
            <p>
              This verified platform account will share this profile. Existing
              non-overlapping history is merged; the duplicate welcome-point
              grant is removed. Conflicting wallets or original predictions
              prevent a merge.
            </p>
            <div className="protocol-buttons">
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  action({ action: "approve", requestId: r.token_hash })
                }
              >
                Approve account and shared history
              </button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  action({ action: "cancel", requestId: r.token_hash })
                }
              >
                Cancel request
              </button>
            </div>
          </div>
        ))}
    </section>
  );
}
