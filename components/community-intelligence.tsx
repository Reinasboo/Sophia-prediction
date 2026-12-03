"use client";
import { useState } from "react";
import { Network } from "lucide-react";
import type { State } from "@/lib/domain";
import { communityIntelligence, COMMUNITY_MINIMUM } from "@/lib/community";

export function CommunityIntelligence({ state }: { state: State }) {
  const pairs = communityIntelligence(state),
    [selected, setSelected] = useState("");
  const current = pairs.find((p) => `${p.a}:${p.b}` === selected) || pairs[0];
  const name = (id: string) =>
    state.groups.find((g) => g.id === id)?.name || "Collective";
  return (
    <section className="panel intelligence-panel">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">COMMUNITY INTELLIGENCE</div>
          <h2>A network of independent minds.</h2>
        </div>
        <Network size={30} />
      </div>
      <p className="muted">
        See where collectives agree, diverge, and forecast more accurately
        across the same resolved events.
      </p>
      {!pairs.length ? (
        <div className="intelligence-empty">
          <div className="intelligence-orbits" aria-hidden="true">
            <i />
            <i />
            <i />
            <span>?</span>
          </div>
          <div>
            <h3>A record comes before a reputation.</h3>
            <p>
              Complete a battle between independent groups to create the first
              connection. Patterns require {COMMUNITY_MINIMUM} shared resolved
              events.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div
            className="intelligence-pairs"
            role="group"
            aria-label="Compare collectives"
          >
            {pairs.map((p) => (
              <button
                key={`${p.a}:${p.b}`}
                onClick={() => setSelected(`${p.a}:${p.b}`)}
                aria-pressed={p === current}
                className={`intelligence-pair ${p === current ? "selected" : ""}`}
              >
                <span>{name(p.a)}</span>
                <i aria-hidden="true" />
                <span>{name(p.b)}</span>
                <small>
                  {p.n} shared {p.n === 1 ? "event" : "events"}
                </small>
              </button>
            ))}
          </div>
          {current && (
            <div className="intelligence-comparison">
              <div className="eyebrow">
                {current.qualified
                  ? "OBSERVED HISTORICAL PATTERN"
                  : `BUILDING THE RECORD · ${current.n}/${COMMUNITY_MINIMUM} EVENTS`}
              </div>
              {current.qualified ? (
                <>
                  <div className="intelligence-metrics">
                    <div>
                      <strong>
                        {current.agreement === null
                          ? "—"
                          : `${Math.round(current.agreement * 100)}%`}
                      </strong>
                      <span>
                        same direction · {current.decisive} decisive events
                      </span>
                    </div>
                    <div>
                      <strong>{current.scoreA.toFixed(4)}</strong>
                      <span>{name(current.a)} · mean consensus Brier</span>
                    </div>
                    <div>
                      <strong>{current.scoreB.toFixed(4)}</strong>
                      <span>{name(current.b)} · mean consensus Brier</span>
                    </div>
                  </div>
                  <p>
                    {current.scoreA === current.scoreB
                      ? "Equal average forecasting error."
                      : `${name(current.scoreA < current.scoreB ? current.a : current.b)} recorded a lower mean forecasting error over these shared events.`}
                  </p>
                  <p className="muted">
                    {name(current.a)} committed first in {current.earlierA}{" "}
                    events; {name(current.b)} in {current.earlierB}. An earlier
                    commitment does not establish earlier discovery.
                  </p>
                </>
              ) : (
                <p>
                  More shared outcomes are needed before displaying agreement
                  and performance patterns.
                </p>
              )}
            </div>
          )}
        </>
      )}
      <p className="fine-print">
        Only resolved, undisputed, non-sample battles with frozen, disjoint
        membership count. Each event counts once. Neutral 50% forecasts are
        excluded from directional agreement. Lower Brier is better. Visible
        history only; no popularity or trading-volume score.
      </p>
    </section>
  );
}
