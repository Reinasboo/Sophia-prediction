"use client";
import { useState } from "react";
import { ArrowRight, ExternalLink, Flag, Link2 } from "lucide-react";
import type { Arena } from "@/lib/domain";
import type { MarketRelationship } from "@/lib/relationships";
import {
  RELATIONSHIP_TYPES,
  RELATIONSHIP_LABELS,
} from "@/lib/relationship-types";
export function RelationshipPanel({
  root,
  markets,
  relationships,
  userId,
  act,
}: {
  root: Arena;
  markets: Arena[];
  relationships: MarketRelationship[];
  userId?: string;
  act: (
    action: string,
    data: Record<string, unknown>,
    success?: string,
  ) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const eligible = markets.filter(
    (a) => !a.sample && !!userId && a.members.includes(userId),
  );
  const entries = relationships.filter(
    (r) =>
      r.rootId === root.id &&
      markets.some((a) => a.id === r.sourceId) &&
      markets.some((a) => a.id === r.targetId),
  );
  const dateInput = (date: string) =>
    new Date(Date.parse(date) - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  async function perform(action: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      return await act(
        action,
        { arenaId: root.id, ...data },
        "Relationship record updated",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel relationship-panel">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">THE ASSUMPTIONS BETWEEN MARKETS</div>
          <h2>Why are these connected?</h2>
        </div>
        <Link2 size={22} />
      </div>
      <p className="muted">
        Inspect the thesis, its evidence and what would invalidate it.
        Confidence is the author’s assessment, not a verified probability or a
        promise of causation.
      </p>
      {!entries.length && (
        <p className="fine-print">
          No typed relationships have been proposed yet. The network groups
          related markets; an explicit relationship adds its reasoning and
          evidence.
        </p>
      )}
      {entries.map((r) => (
        <article className="relationship-card" key={r.id}>
          <div className="relationship-kind">
            <span>{RELATIONSHIP_LABELS[r.type]}</span>
            <span
              className={`badge ${r.status === "INVALIDATED" ? "red" : ""}`}
            >
              {r.status.toLowerCase()}
            </span>
          </div>
          <div className="relationship-pair">
            <strong>{markets.find((a) => a.id === r.sourceId)?.title}</strong>
            <ArrowRight size={16} />
            <strong>{markets.find((a) => a.id === r.targetId)?.title}</strong>
          </div>
          <p>{r.condition}</p>
          <div className="relationship-meta">
            <span>{r.confidence}% author confidence</span>
            <span>{r.direction} direction</span>
            <span>Submitted as {r.provenance.kind.replaceAll("-", " ")}</span>
          </div>
          <p className="fine-print">
            Relevant from {new Date(r.windowStart).toLocaleString()} to{" "}
            {new Date(r.windowEnd).toLocaleString()}.
          </p>
          <div className="relationship-invalidation">
            <Flag size={14} />
            <span>
              <strong>What would invalidate this?</strong>
              {r.invalidation}
            </span>
          </div>
          <div className="relationship-sources">
            {r.evidence.map((e) => (
              <a
                className="text-link"
                href={e.url}
                target="_blank"
                rel="noreferrer"
                key={e.url}
              >
                {e.title}
                <ExternalLink size={12} />
              </a>
            ))}
          </div>
          <details className="relationship-history">
            <summary>Provenance & review history · {r.history.length}</summary>
            <p className="fine-print">
              Method: {r.provenance.method}
              {r.provenance.model ? ` · Model: ${r.provenance.model}` : ""}.
              Provenance is declared by the submitter and is open to review.
            </p>
            {r.history.map((entry) => (
              <div key={entry.id}>
                <span>
                  {entry.action} · {new Date(entry.at).toLocaleString()} ·{" "}
                  {entry.confidence}%
                </span>
                <p>{entry.reason}</p>
                {entry.evidenceUrl && (
                  <a
                    className="text-link"
                    href={entry.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Review evidence <ExternalLink size={12} />
                  </a>
                )}
              </div>
            ))}
          </details>
          {eligible.some((a) => a.id === r.sourceId) &&
            eligible.some((a) => a.id === r.targetId) && (
              <details className="relationship-review">
                <summary>Review this relationship</summary>
                <form
                  className="inline-form"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const form = event.currentTarget,
                      f = new FormData(form);
                    if (
                      await perform("relationship-review", {
                        id: r.id,
                        action: f.get("action"),
                        reason: f.get("reason"),
                        ...(f.get("evidenceUrl")
                          ? { evidenceUrl: f.get("evidenceUrl") }
                          : {}),
                      })
                    )
                      form.reset();
                  }}
                >
                  <label className="field">
                    Review action
                    <select name="action" aria-label="Review action">
                      <option value="challenge">
                        Challenge this assumption
                      </option>
                      <option value="support">Add supporting evidence</option>
                      {(r.createdBy === userId ||
                        root.creatorId === userId) && (
                        <>
                          <option value="invalidate">Mark invalidated</option>
                          <option value="restore">
                            Restore with new evidence
                          </option>
                        </>
                      )}
                    </select>
                  </label>
                  <label className="field">
                    What changed?
                    <textarea
                      name="reason"
                      required
                      minLength={15}
                      maxLength={2000}
                      rows={3}
                    />
                  </label>
                  <label className="field">
                    Review evidence URL
                    <input
                      name="evidenceUrl"
                      type="url"
                      placeholder="https://official-source.example/update"
                    />
                  </label>
                  <button className="button secondary small" disabled={busy}>
                    Save review
                  </button>
                </form>
              </details>
            )}
        </article>
      ))}
      {eligible.length >= 2 && (
        <details className="relationship-composer">
          <summary>Propose an evidence-backed relationship</summary>
          <form
            className="inline-form"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget,
                f = new FormData(form);
              const result = await perform("relationship-create", {
                sourceId: f.get("sourceId"),
                targetId: f.get("targetId"),
                type: f.get("type"),
                direction: f.get("direction"),
                condition: f.get("condition"),
                invalidation: f.get("invalidation"),
                confidence: Number(f.get("confidence")),
                windowStart: new Date(
                  String(f.get("windowStart")),
                ).toISOString(),
                windowEnd: new Date(String(f.get("windowEnd"))).toISOString(),
                evidence: [
                  { title: f.get("sourceTitle"), url: f.get("sourceUrl") },
                ],
                provenance: {
                  kind: f.get("provenance"),
                  method: f.get("method"),
                  ...(f.get("model") ? { model: f.get("model") } : {}),
                },
              });
              if (result) form.reset();
            }}
          >
            <div className="form-grid">
              {["sourceId", "targetId"].map((name, index) => (
                <label className="field" key={name}>
                  {index ? "Target market" : "Source market"}
                  <select
                    name={name}
                    defaultValue={eligible[index]?.id}
                    required
                  >
                    {eligible.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="form-grid">
              <label className="field">
                Relationship type
                <select name="type">
                  {RELATIONSHIP_TYPES.map((type) => (
                    <option value={type} key={type}>
                      {RELATIONSHIP_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Direction
                <select name="direction">
                  <option value="unspecified">Not specified</option>
                  <option value="positive">Same direction / reinforces</option>
                  <option value="negative">Opposite direction</option>
                  <option value="mixed">Mixed / depends on conditions</option>
                </select>
              </label>
            </div>
            <label className="field">
              Conditions and reasoning
              <textarea
                name="condition"
                required
                minLength={15}
                maxLength={2000}
                rows={3}
                placeholder="If this event occurs, this response may become more likely because…"
              />
            </label>
            <label className="field">
              Invalidation conditions
              <textarea
                name="invalidation"
                required
                minLength={15}
                maxLength={2000}
                rows={3}
                placeholder="This thesis would no longer hold if…"
              />
            </label>
            <div className="form-grid">
              <label className="field">
                Relevant window starts
                <input
                  type="datetime-local"
                  name="windowStart"
                  defaultValue={dateInput(
                    root.observationStart || root.created,
                  )}
                  required
                />
              </label>
              <label className="field">
                Relevant window ends
                <input
                  type="datetime-local"
                  name="windowEnd"
                  defaultValue={dateInput(root.deadline)}
                  required
                />
              </label>
            </div>
            <div className="form-grid">
              <label className="field">
                Your confidence (1–99%)
                <input
                  type="number"
                  name="confidence"
                  min={1}
                  max={99}
                  required
                  defaultValue={65}
                />
              </label>
              <label className="field">
                Origin of this proposal
                <select name="provenance">
                  <option value="human-submitted">
                    Human-submitted hypothesis
                  </option>
                  <option value="data-derived">Data-derived assessment</option>
                  <option value="model-suggested">
                    Model-suggested hypothesis
                  </option>
                </select>
              </label>
            </div>
            <label className="field">
              Method / provenance
              <textarea
                name="method"
                required
                minLength={10}
                maxLength={1000}
                rows={2}
                placeholder="Explain how this connection was identified."
              />
            </label>
            <label className="field">
              Model name, if suggested by a model
              <input name="model" maxLength={100} />
            </label>
            <div className="form-grid">
              <label className="field">
                Supporting source title
                <input
                  name="sourceTitle"
                  required
                  minLength={3}
                  maxLength={180}
                />
              </label>
              <label className="field">
                Supporting source URL
                <input
                  name="sourceUrl"
                  type="url"
                  required
                  placeholder="https://official-source.example/release"
                />
              </label>
            </div>
            <button className="button secondary" disabled={busy}>
              Publish relationship
            </button>
            <p className="fine-print">
              This records a reviewable thesis. It does not create a financial
              contract or change either market’s outcome.
            </p>
          </form>
        </details>
      )}
    </section>
  );
}
