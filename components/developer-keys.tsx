"use client";
import { useEffect, useState } from "react";
import { Code2, Copy } from "lucide-react";
export function DeveloperKeys() {
  const [keys, setKeys] = useState<
      {
        id: string;
        name: string;
        scopes: string[];
        expires: number;
        lastUsed?: string;
      }[]
    >([]),
    [token, setToken] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await fetch("/api/developer/keys"),
      j = await r.json();
    if (!r.ok) throw Error(j.error);
    setKeys(j.keys);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function action(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/developer/keys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }),
        j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (j.token) setToken(j.token);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel developer-keys">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">BUILD ON CONVICTION</div>
          <h2>Your developer access.</h2>
        </div>
        <Code2 size={28} />
      </div>
      <p className="muted">
        Connect your agent or application with explicit permissions. Keys expire
        after 90 days and can be revoked at any time. Transaction permissions
        still require your verified wallet’s signature.
      </p>
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          action({
            action: "create",
            name: f.get("name"),
            scopes: f.getAll("scope"),
          });
        }}
      >
        <label className="field">
          Integration name
          <input
            name="name"
            maxLength={60}
            required
            placeholder="My forecasting dashboard"
          />
        </label>
        <label className="consent">
          <input
            type="checkbox"
            name="scope"
            value="arenas:read"
            defaultChecked
          />
          Read arenas available to this profile
        </label>
        <label className="consent">
          <input type="checkbox" name="scope" value="profile:read" />
          Read my public profile and statistics
        </label>
        {[
          ["arenas:write", "Create arenas and manage participation"],
          ["forecasts:write", "Submit verified forecasts and update views"],
          ["evidence:write", "Publish evidence and scenario discussions"],
          [
            "transactions:read",
            "Read transaction status and finish confirmed saves",
          ],
          [
            "transactions:prepare",
            "Prepare USDC transactions for external-wallet signing",
          ],
          [
            "transactions:submit",
            "Broadcast an exact wallet-signed transaction",
          ],
        ].map(([scope, label]) => (
          <label className="consent" key={scope}>
            <input type="checkbox" name="scope" value={scope} />
            {label}
          </label>
        ))}
        <button className="button secondary" disabled={busy}>
          Create access key
        </button>
      </form>
      {token && (
        <div className="link-code">
          <strong>Save this key now. It is shown once.</strong>
          <code>{token}</code>
          <button
            className="text-link"
            onClick={() =>
              navigator.clipboard
                .writeText(token)
                .catch(() => setError("Select and copy the key above."))
            }
          >
            <Copy size={13} />
            Copy access key
          </button>
          <button className="text-link" onClick={() => setToken("")}>
            I saved the key
          </button>
        </div>
      )}
      {keys.map((k) => (
        <div className="link-request" key={k.id}>
          <strong>{k.name}</strong>
          <p>
            {k.scopes.join(" · ")}
            <br />
            Expires {new Date(k.expires).toLocaleDateString()}
            {k.lastUsed
              ? ` · Last used ${new Date(k.lastUsed).toLocaleString()}`
              : ""}
          </p>
          <button
            className="text-link"
            disabled={busy}
            onClick={() => action({ action: "revoke", id: k.id })}
          >
            Revoke key
          </button>
        </div>
      ))}
      <div className="api-example">
        <code>GET /api/v1/arenas?limit=20</code>
        <code>GET /api/v1/arenas/&#123;id&#125;</code>
        <code>GET /api/v1/me</code>
        <code>POST /api/v1/arenas</code>
        <code>POST /api/v1/transactions</code>
        <a
          className="text-link"
          href="/api/v1/openapi.json"
          target="_blank"
          rel="noreferrer"
        >
          OpenAPI specification
        </a>
        <a
          className="text-link"
          href="/llms.txt"
          target="_blank"
          rel="noreferrer"
        >
          Agent integration guide
        </a>
        <p className="fine-print">
          Send Authorization: Bearer YOUR_KEY. 60 requests per minute per key.
          Sealed predictions, invitation codes, and private rooms outside your
          membership are excluded.
        </p>
      </div>
    </section>
  );
}
