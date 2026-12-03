"use client";
import { useState } from "react";
import type { Arena, State, Profile } from "@/lib/domain";
import { oracleResult } from "@/lib/domain";
import { Swords, ShieldCheck, ExternalLink } from "lucide-react";
export function OracleChallenges({
  arena,
  state,
  user,
  act,
}: {
  arena: Arena;
  state: State;
  user?: Profile | null;
  act: (
    action: string,
    data: Record<string, unknown>,
    message?: string,
  ) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false),
    [probability, setProbability] = useState(35);
  const records = (state.oracleChallenges || []).filter(
    (c) => c.arenaId === arena.id,
  );
  return (
    <section className="panel oracle-panel">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">THE ORACLE CHALLENGE</div>
          <h2>Disagree? Put it on the record.</h2>
        </div>
        <Swords size={26} />
      </div>
      {!arena.sample &&
        (arena.source === "polymarket" || arena.marketAddress) && (
          <button
            className="button secondary small"
            onClick={() =>
              act(
                "refresh-reference",
                { arenaId: arena.id },
                "External benchmark refreshed",
              )
            }
          >
            Refresh market reference
          </button>
        )}
      <p className="muted">
        Challenge the group, the crowd, or another forecaster. The exact
        benchmark is frozen with your reasoning and scored against the same
        outcome.
      </p>
      {records.map((c) => {
        const result = oracleResult(state, c);
        return (
          <article className="oracle-record" key={c.id}>
            <div className="section-heading">
              <strong>
                {state.profiles.find((p) => p.id === c.userId)?.name ||
                  "Forecaster"}
              </strong>
              <span
                className={`badge ${result?.improved ? "green" : "orange"}`}
              >
                {result
                  ? result.tie
                    ? "Equal scores"
                    : result.improved
                      ? "Challenge outperformed"
                      : "Benchmark outperformed"
                  : "Awaiting outcome"}
              </span>
            </div>
            <h3>
              {Math.round(c.probability * 100)}% YES{" "}
              <span className="muted">vs.</span> {Math.round(c.benchmark * 100)}
              % YES
            </h3>
            <small>
              {c.benchmarkName} · snapshot{" "}
              {c.benchmarkAt
                ? new Date(c.benchmarkAt).toLocaleString()
                : "illustrative reference"}
            </small>
            <p>{c.reason}</p>
            {c.evidenceUrl && (
              <a
                className="text-link"
                href={c.evidenceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Review evidence <ExternalLink size={12} />
              </a>
            )}
            {result && (
              <div className="data-row">
                <span>Your Brier / benchmark Brier</span>
                <strong>
                  {result.score.toFixed(4)} / {result.benchmark.toFixed(4)}
                </strong>
              </div>
            )}
          </article>
        );
      })}
      {!arena.referenceClosed &&
        !arena.resolution &&
        !!user &&
        arena.members.includes(user.id) &&
        Date.parse(arena.deadline) > Date.now() && (
          <form
            className="inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const value = String(f.get("target"));
              const [target, targetUserId] = value.split(":");
              setBusy(true);
              try {
                await act(
                  "oracle-create",
                  {
                    arenaId: arena.id,
                    target,
                    targetUserId: targetUserId || undefined,
                    probability,
                    reason: f.get("reason"),
                    evidenceUrl: f.get("url"),
                  },
                  "Original Oracle challenge recorded",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="field">
              The benchmark
              <select name="target" required defaultValue="">
                <option value="">Choose the conviction you challenge</option>
                {arena.snapshot && (
                  <option value="group">
                    Original group · {Math.round(arena.snapshot.share)}% YES
                  </option>
                )}
                {arena.crowd !== undefined && (
                  <option value="crowd">
                    Crowd reference · {Math.round(arena.crowd)}% YES
                  </option>
                )}
                {state.predictions
                  .filter(
                    (p) =>
                      p.arenaId === arena.id &&
                      p.revealed &&
                      p.userId !== user?.id,
                  )
                  .map((p) => (
                    <option key={p.id} value={`member:${p.userId}`}>
                      {state.profiles.find((v) => v.id === p.userId)?.name} ·
                      original forecast
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              Your independent YES estimate · {probability}%
              <input
                type="range"
                min="1"
                max="99"
                value={probability}
                onChange={(e) => setProbability(Number(e.target.value))}
              />
            </label>
            <label className="field">
              Why is the benchmark wrong?
              <textarea
                name="reason"
                minLength={20}
                maxLength={3000}
                placeholder="The assumption I challenge, and the evidence behind my estimate…"
                required
              />
            </label>
            <label className="field">
              Supporting source
              <input
                name="url"
                type="url"
                placeholder="https://evidence-source.com (optional)"
              />
            </label>
            <button className="button secondary" disabled={busy}>
              <ShieldCheck size={15} />
              Record an immutable challenge
            </button>
          </form>
        )}
      {(!user || !arena.members.includes(user.id)) && (
        <div className="participation-note">
          <ShieldCheck size={19} />
          <div>
            <strong>Your forecast, on the record.</strong>
            <p>Join this arena to challenge a revealed benchmark.</p>
          </div>
        </div>
      )}
      <p className="fine-print">
        Brier scores measure forecasting quality; lower is better. Oracle
        results stay separate from the original event score.{" "}
        {arena.sample ? "This arena and its references are illustrative." : ""}
      </p>
    </section>
  );
}
