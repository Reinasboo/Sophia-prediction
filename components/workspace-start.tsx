"use client";
import { ArrowUpRight, Check, Plus, Target, Orbit } from "lucide-react";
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
  importMarket,
  explore,
  open,
  networks,
  hasNetwork = false,
}: {
  state: State;
  user: Profile | null;
  create: () => void;
  importMarket: () => void;
  explore: () => void;
  open: (id: string) => void;
  networks: () => void;
  /** A real network is shown below, so the illustrative primer is not needed. */
  hasNetwork?: boolean;
}) {
  const [dimension, setDimension] = useState<MarketDimension>("event");
  const rooms = state.arenas.filter(
    (a) => !a.sample && a.members.includes(user?.id || ""),
  );
  const originals = state.predictions.filter((p) => p.userId === user?.id);
  // What needs this person, most blocking first. A creator's step blocks everyone else,
  // so pool setup, launch and resolution come before personal reminders.
  const now = Date.now();
  const tasks = rooms
    .flatMap((a) => {
      const prediction = originals.find((p) => p.arenaId === a.id);
      const creator = a.creatorId === user?.id;
      const commitOpen = Date.parse(a.commitDeadline) > now;
      const ended = Date.parse(a.deadline) <= now;
      const usdc = a.currency === "USDC";
      const task = (
        priority: number,
        label: string,
        action: string,
        deadline: string,
      ) => [{ arena: a, label, action, deadline, priority }];
      if (
        creator &&
        usdc &&
        !a.vaultAddress &&
        commitOpen &&
        a.stage === "COMMITMENT_OPEN"
      )
        return task(
          0,
          "No one can bet until its pool is open",
          "Open the USDC pool",
          a.commitDeadline,
        );
      if (
        creator &&
        usdc &&
        a.vaultAddress &&
        !a.marketAddress &&
        !commitOpen &&
        !ended &&
        !a.resolution
      )
        return task(1, "Funding has closed", "Launch trading", a.deadline);
      if (creator && !a.resolution && ended && a.stage !== "VOIDED")
        return task(
          1,
          "The deadline has passed",
          "Resolve the market",
          a.deadline,
        );
      if (prediction?.funding && a.resolution)
        return task(
          2,
          `Resolved ${a.resolution.side}`,
          "Check your payout",
          a.deadline,
        );
      if (a.stage === "COMMITMENT_OPEN" && !prediction && commitOpen)
        return task(
          3,
          a.vaultAddress
            ? "Your forecast is open"
            : "Waiting for the pool to open",
          "Make your call",
          a.commitDeadline,
        );
      if (a.stage === "COMMITMENT_OPEN" && creator && !commitOpen)
        return task(
          2,
          "Commitment window closed",
          "Review the market",
          a.commitDeadline,
        );
      if (
        a.sophia?.status === "OPEN" &&
        Date.parse(a.sophia.deadline) > now &&
        !a.sophia.predictions.some((p) => p.userId === user?.id)
      )
        return task(
          3,
          "A consequence to forecast",
          "Open Sophia round",
          a.sophia.deadline,
        );
      return [];
    })
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        Date.parse(a.deadline) - Date.parse(b.deadline),
    )
    .slice(0, 3);
  if (rooms.length)
    return (
      <section className="workspace-brief" aria-label="Your workspace">
        <div className="workspace-brief-heading">
          <div>
            <h1>{tasks.length ? "Your next moves." : "You’re up to date."}</h1>
          </div>
          <div className="workspace-brief-actions">
            <span>
              {originals.length
                ? `${originals.length} of ${rooms.length} ${rooms.length === 1 ? "market" : "markets"} forecast`
                : `${rooms.length} ${rooms.length === 1 ? "market" : "markets"} joined, none forecast yet`}
            </span>
            <button className="button secondary" onClick={importMarket}>
              Import market <ArrowUpRight size={14} />
            </button>
            <button className="button" onClick={create}>
              Create event <Plus size={14} />
            </button>
          </div>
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
    <section
      className={`workspace-welcome${hasNetwork ? " compact" : ""}`}
      aria-label="Get started with Sophia"
    >
      <div className="workspace-welcome-story">
        <h1>
          {user ? (
            <>
              Start with a question.
              <br />
              See what follows.
            </>
          ) : (
            <>
              See the event.
              <br />
              Map what follows.
            </>
          )}
        </h1>
        <p>
          Connect what happens, who responds, what changes, and which outcomes
          arrive together—in one readable market network.
        </p>
        <div className="workspace-welcome-actions">
          <button className="button" onClick={networks}>
            Explore market networks
            <ArrowUpRight size={17} />
          </button>
          <button className="button secondary" onClick={create}>
            Create an event
            <Plus size={15} />
          </button>
        </div>
        <div className="workspace-tool-links">
          <button className="workspace-example-link" onClick={explore}>
            Explore a guided example
            <ArrowUpRight size={13} />
          </button>
          <button className="workspace-example-link" onClick={importMarket}>
            Import a public market
            <Plus size={13} />
          </button>
        </div>
        <div className="workspace-assurance">
          <Check size={14} />
          USDC markets on Solana devnet. You approve every transaction in your
          own wallet.
        </div>
      </div>
      {!hasNetwork && (
        <div className="workspace-method network-primer">
          <div className="primer-heading">
            <span className="eyebrow">
              <Orbit size={13} /> How a network works
            </span>
            <span>Illustration, not live markets</span>
          </div>
          <div className="primer-map">
            <svg
              className="primer-connections"
              viewBox="0 0 600 230"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M300 49 C300 96 74 80 74 172" />
              <path d="M300 49 C300 96 224 80 224 172" />
              <path d="M300 49 C300 96 376 80 376 172" />
              <path d="M300 49 C300 96 526 80 526 172" />
            </svg>
            <div className="primer-event-card">
              <span className="primer-event-mark">
                <Target size={16} />
              </span>
              <span className="primer-event-copy">
                <small>THE CENTRAL EVENT</small>
                <strong>U.S. tariffs on China</strong>
              </span>
              <span className="primer-event-count">4 dimensions</span>
            </div>
            <div
              className="primer-branches"
              aria-label="Explore the four market dimensions"
            >
              {MARKET_DIMENSIONS.map((d, index) => {
                const labels = [
                  "Events",
                  "Actions",
                  "Consequences",
                  "Combinations",
                ];
                const examples = [
                  "Will tariffs take effect?",
                  "Will China retaliate?",
                  "Will gold rise?",
                  "Gold up as yuan falls?",
                ];
                return (
                  <button
                    key={d}
                    className={`primer-market primer-market-${d}`}
                    aria-pressed={dimension === d}
                    onClick={() => setDimension(d)}
                  >
                    <span className="primer-market-topline">
                      <i>0{index + 1}</i>
                      <small>{labels[index]}</small>
                      <ArrowUpRight size={13} />
                    </span>
                    <strong>{examples[index]}</strong>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="primer-description" aria-live="polite">
            <span className="primer-description-index">
              0{MARKET_DIMENSIONS.indexOf(dimension) + 1}
            </span>
            <div>
              <strong>{DIMENSION_COPY[dimension].question}</strong>
              <p>{DIMENSION_COPY[dimension].description}</p>
            </div>
          </div>
          <p className="primer-note">
            A shared event. Separate rules, liquidity and USDC pools.
          </p>
        </div>
      )}
    </section>
  );
}
