"use client";
import { useEffect, useState } from "react";
import { Link, RefreshCw } from "lucide-react";
export function GroupConnections({ groupId }: { groupId: string }) {
  const [opened, setOpened] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [code, setCode] = useState<{ code: string; platform: string } | null>(null),
    [records, setRecords] = useState<{
      requests: {
        id: string;
        platform: string;
        destination?: { name: string };
      }[];
      connections: { id: string; platform: string; name: string }[];
    }>({ requests: [], connections: [] });
  async function load() {
    const r = await fetch(
      `/api/platform/groups?groupId=${encodeURIComponent(groupId)}`,
    );
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    setRecords(j);
  }
  useEffect(() => {
    if (opened) load().catch((e) => setError(e.message));
  }, [opened, groupId]);
  async function action(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/platform/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, groupId }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (data.action === "prepare") setCode(j);
      else setCode(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="group-connections">
      <button
        className="text-link"
        aria-expanded={opened}
        onClick={() => setOpened(!opened)}
      >
        <Link size={14} />
        Manage chat connections
      </button>
      {opened && (
        <div className="connection-details">
          <p className="fine-print">
            Both a platform administrator and this collective’s owner must
            approve a connection.
          </p>
          {error && (
            <p role="alert" className="error-banner">
              {error}
            </p>
          )}
          <div className="protocol-buttons">
            {["telegram", "discord"].map((platform) => (
              <button
                className="button small secondary"
                key={platform}
                disabled={busy}
                onClick={() => action({ action: "prepare", platform })}
              >
                Connect {platform}
              </button>
            ))}
          </div>
          {code && (
            <div className="link-code">
              <p>
                Run this within ten minutes in the destination{" "}
                {code.platform === "telegram"
                  ? "Telegram group"
                  : "Discord channel"}
                :
              </p>
              <code>
                {code.platform === "telegram"
                  ? "/connect"
                  : "/prediction connect"}{" "}
                {code.code}
              </code>
              <button
                className="text-link"
                onClick={() =>
                  navigator.clipboard
                    .writeText(
                      `${code.platform === "telegram" ? "/connect" : "/prediction connect"} ${code.code}`,
                    )
                    .catch(() => setError("Select and copy the command above."))
                }
              >
                Copy command
              </button>
            </div>
          )}
          <button
            className="text-link"
            onClick={() => load().catch((e) => setError(e.message))}
          >
            <RefreshCw size={13} />
            Refresh verification
          </button>
          {records.requests
            .filter((r) => r.destination)
            .map((r) => (
              <div className="link-request" key={r.id}>
                <strong>{r.destination!.name}</strong>
                <p>
                  Verify this is the intended destination. Connecting does not
                  grant chat members access to private rooms.
                </p>
                <button
                  className="button small secondary"
                  disabled={busy}
                  onClick={() => action({ action: "approve", id: r.id })}
                >
                  Approve {r.platform} group
                </button>
              </div>
            ))}
          {records.connections.map((c) => (
            <div className="link-request" key={c.id}>
              <strong>{c.name}</strong>
              <p>{c.platform} · connected</p>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => action({ action: "disconnect", id: c.id })}
              >
                Disconnect destination
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
