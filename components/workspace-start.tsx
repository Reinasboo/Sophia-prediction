"use client";
import {
  ArrowUpRight,
  Check,
  LockKeyhole,
  Users,
  Target,
  ArrowRight,
} from "lucide-react";
import type { State, Profile } from "@/lib/domain";
import { useState } from "react";
import {
  MARKET_DIMENSIONS,
  DIMENSION_COPY,
  type MarketDimension,
} from "@/lib/market-network";

export function WorkspaceStart({
  state,
  user,
  create,
  explore,
  open,
  networks,
}: {
  state: State;
  user: Profile | null;
  create: () => void;
  explore: () => void;
  open: (id: string) => void;
  networks: () => void;
}) {
  const [dimension, setDimension] = useState<MarketDimension>("event");
  const rooms = state.arenas.filter(
    (a) => !a.sample && a.members.includes(user?.id || ""),
  );
  const originals = state.predictions.filter((p) => p.userId === user?.id);
  const tasks = rooms
    .flatMap((a) => {
      const prediction = originals.find((p) => p.arenaId === a.id);
      if (
        a.stage === "COMMITMENT_OPEN" &&
        !prediction &&
        Date.parse(a.commitDeadline) > Date.now()
      )
        return [
          {
            arena: a,
            label: "Your forecast is open",
            deadline: a.commitDeadline,
            action: "Make your call",
          },
        ];
      if (
        a.stage === "COMMITMENT_OPEN" &&
        a.creatorId === user?.id &&
        Date.parse(a.commitDeadline) <= Date.now()
      )
        return [
          {
            arena: a,
            label: "Commitment window closed",
            deadline: a.commitDeadline,
            action: "Review the room",
          },
        ];
      if (
        !a.resolution &&
        a.creatorId === user?.id &&
        Date.parse(a.deadline) <= Date.now()
      )
        return [
          {
            arena: a,
            label: "Resolution needs attention",
            deadline: a.deadline,
            action: "Review outcome",
          },
        ];
      if (
        a.sophia?.status === "OPEN" &&
        Date.parse(a.sophia.deadline) > Date.now() &&
        !a.sophia.predictions.some((p) => p.userId === user?.id)
      )
        return [
          {
            arena: a,
            label: "A consequence to forecast",
            deadline: a.sophia.deadline,
            action: "Open Sophia round",
          },
        ];
      return [];
    })
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    .slice(0, 3);
  if (rooms.length)
    return (
      <section className="workspace-brief" aria-label="Your workspace">
        <div className="workspace-brief-heading">
          <div>
            <span className="eyebrow">YOUR FORECASTING DESK</span>
            <h2>{tasks.length ? "Your next moves." : "You’re up to date."}</h2>
          </div>
          <span>
            {rooms.length} {rooms.length === 1 ? "arena" : "arenas"} ·{" "}
            {originals.length} original forecasts
          </span>
        </div>
        {tasks.length ? (
          <div className="workspace-tasks">
            {tasks.map((t) => (
              <button key={t.arena.id} onClick={() => open(t.arena.id)}>
                <span className="task-label">{t.label}</span>
                <strong>{t.arena.title}</strong>
                <span className="task-action">
                  {t.action}
                  <ArrowUpRight size={16} />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">
            Your existing rooms are ready in My arenas. Start a new question
            whenever your circle has something worth forecasting.
          </p>
        )}
      </section>
    );
  return (
    <section className="workspace-welcome" aria-label="Get started with Sophia">
      <div className="workspace-welcome-story">
        <div className="eyebrow">
          {user ? `YOUR WORKSPACE IS READY` : "ONE EVENT. FOUR WAYS TO TRADE."}
        </div>
        <h2>
          {user ? (
            "Start your first prediction."
          ) : (
            <>
              See the event.
              <br />
              Connect the outcomes.
            </>
          )}
        </h2>
        <p>
          A policy decision can move an entire market. Explore what happens, who
          responds, and which consequences follow. Build your view with
          independently funded USDC markets.
        </p>
        <div className="workspace-welcome-actions">
          <button className="button" onClick={create}>
            Create your first arena
            <ArrowUpRight size={17} />
          </button>
          <button className="text-link" onClick={networks}>
            Explore market networks <ArrowRight size={15} />
          </button>
        </div>
        <div className="workspace-example-link">
          <button className="text-link" onClick={explore}>
            Explore examples
            <ArrowRight size={15} />
          </button>
        </div>
        <div className="workspace-assurance">
          <Check size={14} />
          USDC predictions<span>·</span>Solana devnet<span>·</span>Private by
          default
        </div>
      </div>
      <div className="workspace-method network-primer">
        <div className="primer-heading">
          <span className="eyebrow">THE OPPORTUNITY NETWORK</span>
          <span>01 — 04</span>
        </div>
        <div className="primer-event">
          <span className="primer-orbit" aria-hidden="true">
            <Target size={22} />
          </span>
          <strong>
            One event.
            <br />
            <span>Many possible outcomes.</span>
          </strong>
        </div>
        <div
          className="primer-branches"
          aria-label="Explore the four market dimensions"
        >
          {MARKET_DIMENSIONS.map((d, index) => (
            <button
              key={d}
              aria-pressed={dimension === d}
              onClick={() => setDimension(d)}
            >
              <span>0{index + 1}</span>
              <strong>
                {d === "consequence"
                  ? "Consequences"
                  : d === "correlation"
                    ? "Combinations"
                    : d === "action"
                      ? "Actions"
                      : "Events"}
              </strong>
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
        <div className="primer-description" aria-live="polite">
          <strong>{DIMENSION_COPY[dimension].question}</strong>
          <p>{DIMENSION_COPY[dimension].description}</p>
        </div>
        <p className="primer-note">
          Each market has its own rules, liquidity and USDC pool.
        </p>
      </div>
    </section>
  );
}
