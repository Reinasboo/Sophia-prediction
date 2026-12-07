"use client";
import { useState, useEffect } from "react";
import type { Arena } from "@/lib/domain";
export function ArenaAnnouncements({
  arena,
  act,
}: {
  arena: Arena;
  act: (
    a: string,
    d: Record<string, unknown>,
    message?: string,
  ) => Promise<unknown>;
}) {
  const [records, setRecords] = useState<{
      groups: {
        id: string;
        name: string;
        destinations: { platform: string; name: string }[];
      }[];
      jobs: { id: string; status: string; error?: string; attempts: number }[];
    }>({ groups: [], jobs: [] }),
    [selected, setSelected] = useState(arena.announcementGroupId || ""),
    [error, setError] = useState("");
  async function load() {
    try {
      const r = await fetch(
        `/api/announcements?arenaId=${encodeURIComponent(arena.id)}`,
      );
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setRecords(j);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
  }, [arena.id, arena.announcementGroupId]);
  return (
    <section className="rule announcement-settings">
      <h3>Chat announcements</h3>
      <p>
        Share this question, its private invite link, and future reveal,
        resolution, dispute, and consequence updates with an explicitly
        connected group. Every member of that destination can use the invite to
        join.
      </p>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <label className="field">
        Share with a group
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Sharing disabled</option>
          {records.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      {selected &&
        records.groups
          .find((g) => g.id === selected)
          ?.destinations.map((d) => (
            <p className="fine-print" key={d.platform + d.name}>
              {d.platform} · {d.name}
            </p>
          ))}
      <button
        className="button secondary small"
        onClick={async () => {
          const result = await act(
            "arena-announcements",
            { arenaId: arena.id, groupId: selected },
            selected
              ? "Sharing turned on. The first announcement is queued."
              : "Sharing turned off",
          );
          if (result) await load();
        }}
      >
        {selected
          ? "Share this market and turn on announcements"
          : "Disable announcements"}
      </button>
      {!records.groups.length && (
        <p className="fine-print">
          Connect and approve a chat destination on Groups first.
        </p>
      )}
      <button className="text-link" onClick={load}>
        Refresh delivery status
      </button>
      {records.jobs.map((j) => (
        <div className="announcement-status" key={j.id}>
          <strong>{j.status}</strong>
          <span>
            {j.attempts} delivery attempts{j.error ? ` · ${j.error}` : ""}
          </span>
        </div>
      ))}
      <p className="fine-print">
        Delivery requires a configured scheduler and bot. Unknown delivery is
        held for review to avoid duplicate posts.
      </p>
    </section>
  );
}
