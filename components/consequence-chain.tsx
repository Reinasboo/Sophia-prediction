"use client";
import { formatDate } from "@/lib/format";
import { ArrowUpRight, GitBranch, Plus } from "lucide-react";
import type { Arena } from "@/lib/domain";
export function ConsequenceChain({
  arena,
  arenas,
  canCreate,
  create,
  open,
}: {
  arena: Arena;
  arenas: Arena[];
  canCreate: boolean;
  create: () => void;
  open: (id: string) => void;
}) {
  const parent = arenas.find((a) => a.id === arena.parentArenaId),
    children = arenas.filter((a) => a.parentArenaId === arena.id);
  return (
    <section className="panel consequence-chain">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Consequence forecasts</span>
          <h2>What follows from here?</h2>
        </div>
        <GitBranch size={22} />
      </div>
      <p className="muted">
        Turn a consequence into a question your circle can resolve. Each branch
        keeps its own sealed originals, evidence, outcome, and score.
      </p>
      {parent && (
        <button
          className="consequence-parent text-link"
          onClick={() => open(parent.id)}
        >
          From: {parent.title}
          <ArrowUpRight size={14} />
        </button>
      )}
      <div className="consequence-rooms">
        {children.map((a) => (
          <button key={a.id} onClick={() => open(a.id)}>
            <span>
              {a.resolution
                ? `Resolved ${a.resolution.side}`
                : a.snapshot
                  ? "Originals revealed"
                  : "Sealed forecasting"}
            </span>
            <strong>{a.title}</strong>
            <span>
              {a.members.length} members ·{" "}
              {a.resolution
                ? "Independent result"
                : formatDate(a.deadline)}
              <ArrowUpRight size={15} />
            </span>
          </button>
        ))}
      </div>
      {!children.length && (
        <p className="fine-print">
          No visible consequence markets yet. A related question can be recorded
          before this event resolves.
        </p>
      )}
      {canCreate && (
        <button className="button secondary" onClick={create}>
          <Plus size={15} />
          Create consequence forecast
        </button>
      )}
    </section>
  );
}
