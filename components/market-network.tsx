"use client";
import { useState } from "react";
import { ArrowUpRight, Plus, GitBranch, Clock3, Link2 } from "lucide-react";
import type { Arena } from "@/lib/domain";
import type { MarketRelationship } from "@/lib/relationships";
import { RelationshipPanel } from "./relationship-panel";
import { NetworkDesk } from "./network-desk";
import { OpportunityMap } from "./opportunity-map";
import {
  MARKET_DIMENSIONS,
  DIMENSION_COPY,
  networkRoot,
  networkMembers,
  correlationOutcome,
  type MarketDimension,
} from "@/lib/market-network";
export function MarketNetwork({
  arena,
  arenas,
  userId,
  create,
  open,
  relationships = [],
  act,
  wallet,
}: {
  arena: Arena;
  arenas: Arena[];
  userId?: string;
  wallet?: string;
  create: (root: Arena, dimension: MarketDimension) => void;
  open: (id: string) => void;
  relationships?: MarketRelationship[];
  act?: (
    action: string,
    data: Record<string, unknown>,
    success?: string,
  ) => Promise<unknown>;
}) {
  const root = networkRoot(arena, arenas),
    markets = networkMembers(arena, arenas);
  const [view, setView] = useState<"Map" | "Markets">("Map");
  return (
    <section className="market-network" aria-label="Connected market network">
      <div className="network-intro">
        <span className="eyebrow accent">
          ONE EVENT. MULTIPLE CONNECTED MARKETS.
        </span>
        <h2>Trade the whole story.</h2>
        <p>
          Follow the event, the response, the consequences, and the outcomes
          that happen together.
        </p>
      </div>
      <div className="network-view-toolbar">
        <span>
          {markets.length} markets ·{" "}
          {relationships.filter((r) => r.rootId === root.id).length}{" "}
          relationships
        </span>
        <div role="group" aria-label="Network display">
          {(["Map", "Markets"] as const).map((name) => (
            <button
              key={name}
              aria-pressed={view === name}
              onClick={() => setView(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {view === "Map" ? (
        <OpportunityMap
          root={root}
          markets={markets}
          relationships={relationships}
          open={open}
        />
      ) : (
        <>
          <button className="network-event" onClick={() => open(root.id)}>
            <span className="network-event-icon">
              <GitBranch size={23} />
            </span>
            <span>
              <small>THE EVENT AT THE CENTRE</small>
              <strong>{root.title}</strong>
              <span>
                {markets.length} connected{" "}
                {markets.length === 1 ? "market" : "markets"} · USDC on Solana
                devnet
              </span>
            </span>
            <ArrowUpRight size={19} />
          </button>
          <div className="network-dimensions">
            {MARKET_DIMENSIONS.map((dimension, index) => {
              const copy = DIMENSION_COPY[dimension],
                entries = markets.filter(
                  (a) =>
                    (a.marketDimension ||
                      (a.parentArenaId ? "consequence" : "event")) ===
                    dimension,
                );
              return (
                <section
                  key={dimension}
                  className={`network-dimension dimension-${dimension}`}
                >
                  <div className="network-dimension-heading">
                    <span>0{index + 1}</span>
                    <Link2 size={15} />
                  </div>
                  <h3>{copy.title}</h3>
                  <p className="network-question">{copy.question}</p>
                  <p className="fine-print">{copy.description}</p>
                  <div className="network-markets">
                    {entries.map((a) => (
                      <button
                        className={`network-market ${a.id === arena.id ? "selected" : ""}`}
                        key={a.id}
                        onClick={() => open(a.id)}
                      >
                        <span className="network-market-state">
                          {a.resolution
                            ? `Resolved ${a.resolution.side}`
                            : a.marketAddress &&
                                Date.parse(a.deadline) > Date.now()
                            ? "Pool launched · check availability"
                              : a.vaultAddress
                                ? "Pool connected"
                                : "Awaiting USDC pool"}
                        </span>
                        <strong>{a.title}</strong>
                        <span>
                          <Clock3 size={12} />
                          {new Date(a.deadline).toLocaleDateString()}
                          <ArrowUpRight size={13} />
                        </span>
                      </button>
                    ))}
                  </div>
                  {!entries.length && (
                    <div className="network-empty">
                      No{" "}
                      {dimension === "consequence"
                        ? "asset or consequence"
                        : dimension}{" "}
                      markets yet.
                    </div>
                  )}
                  {!root.sample && userId && root.members.includes(userId) && (
                    <button
                      className="network-add"
                      onClick={() => create(root, dimension)}
                    >
                      <Plus size={14} />
                      Add{" "}
                      {dimension === "consequence"
                        ? "asset / consequence"
                        : dimension}{" "}
                      market
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
      {act && (
        <RelationshipPanel
          root={root}
          markets={markets}
          relationships={relationships}
          userId={userId}
          act={act}
        />
      )}
      <NetworkDesk
        key={`${root.id}:${userId || "guest"}`}
        root={root}
        markets={markets}
        relationships={relationships}
        userId={userId}
        wallet={wallet}
      />
      {arena.correlation && (
        <section className="panel correlation-conditions">
          <div className="eyebrow accent">COMBINATION CONTRACT</div>
          <h3>
            {arena.correlation.operator === "ANY"
              ? "At least one condition must happen."
              : "Every condition must happen."}
          </h3>
          <p>
            From {new Date(arena.correlation.windowStart).toLocaleString()} to{" "}
            {new Date(arena.correlation.windowEnd).toLocaleString()}. The linked
            markets’ published rules define their observation windows.
          </p>
          {arena.correlation.legs.map((leg, i) => (
            <button
              className="correlation-leg"
              key={leg.arenaId}
              onClick={() => open(leg.arenaId)}
            >
              <span>
                {i
                  ? arena.correlation?.operator === "ANY"
                    ? "OR"
                    : "AND"
                  : "IF"}
              </span>
              <strong>
                {arenas.find((a) => a.id === leg.arenaId)?.title ||
                  "Linked outcome unavailable"}
              </strong>
              <span className="badge">{leg.side}</span>
              <ArrowUpRight size={14} />
            </button>
          ))}
          <p className="fine-print">
            {correlationOutcome(arena.correlation, arenas).reason} A missing,
            voided or disputed source prevents resolution. Connections describe
            a thesis, not proof of causation or a statistical correlation
            estimate.
          </p>
        </section>
      )}
      <p className="network-disclosure">
        Each market has its own USDC pool, liquidity, deadline and resolution. A
        connection does not share funds or guarantee a return. Test USDC has no
        real value. Original asset markets can use published non-crypto data
        sources; the separate Pyth reaction round supports BTC, ETH and SOL.
      </p>
    </section>
  );
}
