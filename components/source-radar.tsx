"use client";
import { useState } from "react";
import { Radio, ExternalLink, Download } from "lucide-react";
export function SourceRadar({
  signedIn,
  importEvent,
}: {
  signedIn: boolean;
  importEvent: (url: string) => void;
}) {
  const [feed, setFeed] = useState<{
      source: string;
      retrievedAt: string;
      events: { id: string; title: string; deadline: string; url: string }[];
    } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/radar"),
        j = await r.json();
      if (!r.ok) throw Error(j.error);
      setFeed(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel source-radar">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">AHEAD OF THE QUESTION</div>
          <h2>Bring the next event into focus.</h2>
        </div>
        <Radio size={28} />
      </div>
      <p className="muted">
        Load upcoming source events, then create an independent room for your
        circle. Provider deadlines can change; source markets remain on
        Polymarket.
      </p>
      <div className="protocol-buttons">
        <button
          className="button secondary"
          disabled={busy || !signedIn}
          onClick={load}
        >
          {busy
            ? "Checking source events…"
            : feed
              ? "Refresh source events"
              : "Load upcoming source events"}
        </button>
        {signedIn && (
          <a className="button secondary" href="/api/calendar">
            <Download size={15} />
            Export my deadlines
          </a>
        )}
      </div>
      {!signedIn && (
        <p className="fine-print">
          Create a profile to load provider events and export deadlines.
        </p>
      )}
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {feed && (
        <>
          <p className="fine-print">
            {feed.source} · retrieved{" "}
            {new Date(feed.retrievedAt).toLocaleString()}. This is a source
            snapshot.
          </p>
          <div className="source-events">
            {feed.events.map((e) => (
              <article key={e.id}>
                <small>{new Date(e.deadline).toLocaleString()}</small>
                <h3>{e.title}</h3>
                <div className="protocol-buttons">
                  <button
                    className="button secondary small"
                    onClick={() => importEvent(e.url)}
                  >
                    Create a room from this event
                  </button>
                  <a
                    className="text-link"
                    href={e.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Original source
                    <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            ))}
          </div>
          {!feed.events.length && (
            <p>
              No eligible upcoming binary events were returned. Refresh later or
              import a source URL directly.
            </p>
          )}
        </>
      )}
      <p className="fine-print">
        Calendar export includes upcoming deadlines for your joined, non-sample
        rooms. It contains private room titles: choose where you import it.
        Export again after deadlines change. Connected-group reminders are
        managed by each room’s creator.
      </p>
    </section>
  );
}
