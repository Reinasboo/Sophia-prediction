"use client";
import { Plus } from "lucide-react";
import type { Arena } from "@/lib/domain";
import {
  networkMembers,
  networkRoot,
  type MarketDimension,
} from "@/lib/market-network";
import styles from "./network-hero.module.css";

const BRANCHES: { dimension: MarketDimension; question: string; add: string }[] =
  [
    { dimension: "event", question: "What else happens?", add: "Add an outcome" },
    { dimension: "action", question: "Who responds?", add: "Add a response" },
    { dimension: "consequence", question: "What moves?", add: "Add a consequence" },
    { dimension: "correlation", question: "What happens together?", add: "Add a combination" },
  ];

const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

/** Plain-language market state, derived only from recorded app and chain fields. */
export function marketState(a: Arena, now = Date.now()) {
  if (a.resolution) return { text: `Resolved ${a.resolution.side}`, tone: "done" };
  if (a.stage === "VOIDED") return { text: "Voided", tone: "done" };
  if (a.marketAddress && Date.parse(a.deadline) > now)
    return a.crowd === undefined
      ? { text: "Trading", tone: "live" }
      : { text: `${Math.round(a.crowd)}% YES`, tone: "live" };
  if (Date.parse(a.deadline) <= now) return { text: "Awaiting result", tone: "quiet" };
  if (a.vaultAddress && Date.parse(a.commitDeadline) > now)
    return { text: "Funding open", tone: "open" };
  if (a.vaultAddress) return { text: "Awaiting launch", tone: "quiet" };
  return { text: "Needs a USDC pool", tone: "quiet" };
}

function combinationRule(c: NonNullable<Arena["correlation"]>) {
  const n = c.legs.length;
  if (c.operator === "ALL") return n === 2 ? "Both must happen." : `All ${n} must happen.`;
  return n === 2 ? "Either can happen." : `Any of ${n} can happen.`;
}

/** The largest real network the viewer can see, or undefined when none has branches. */
export function featuredNetwork(arenas: Arena[]) {
  const roots = arenas.filter((a) => !a.parentArenaId && !a.sample);
  let best: { root: Arena; members: Arena[] } | undefined;
  for (const root of roots) {
    const members = networkMembers(root, arenas);
    if (members.length > 1 && (!best || members.length > best.members.length))
      best = { root, members };
  }
  return best;
}

export function NetworkHero({
  arenas,
  userId,
  open,
  openNetworks,
  add,
}: {
  arenas: Arena[];
  userId?: string;
  open: (id: string) => void;
  openNetworks: () => void;
  add: (parent: Arena, dimension: MarketDimension) => void;
}) {
  const network = featuredNetwork(arenas);
  if (!network) return null;
  const { root, members } = network;
  const canAdd = !!userId && root.members.includes(userId);
  const branches = BRANCHES.map((b) => ({
    ...b,
    markets: members.filter(
      (a) =>
        a.id !== root.id &&
        networkRoot(a, arenas).id === root.id &&
        (a.marketDimension || "event") === b.dimension,
    ),
  })).filter((b) => b.markets.length || (canAdd && b.dimension !== "event"));
  const state = marketState(root);
  const connected = members.length - 1;
  return (
    <section className={styles.hero} aria-labelledby="network-hero-title">
      <div className={styles.meta}>
        <span>
          Event network with {connected} connected{" "}
          {connected === 1 ? "market" : "markets"}
        </span>
        <button className={styles.all} onClick={openNetworks}>
          See every network
        </button>
      </div>
      <button className={styles.event} onClick={() => open(root.id)}>
        <h2 id="network-hero-title">{root.title}</h2>
      </button>
      <p className={styles.facts}>
        <span>
          Predictions close{" "}
          <time dateTime={root.commitDeadline}>
            {dateFormat.format(new Date(root.commitDeadline))}
          </time>
        </span>
        <span>
          Resolves{" "}
          <time dateTime={root.deadline}>
            {dateFormat.format(new Date(root.deadline))}
          </time>
        </span>
        <span className={styles[state.tone]}>{state.text}</span>
      </p>
      <div
        className={styles.tree}
        style={{ "--branches": branches.length } as React.CSSProperties}
      >
        <span className={styles.trunk} aria-hidden="true" />
        <span className={styles.rail} aria-hidden="true" />
        {branches.map((b) => (
          <div className={styles.branch} key={b.dimension}>
            <h3>{b.question}</h3>
            <ul>
              {b.markets.map((a) => {
                const s = marketState(a);
                return (
                  <li key={a.id}>
                    <button onClick={() => open(a.id)}>
                      <strong>{a.title}</strong>
                      <span className={styles[s.tone]}>
                        {a.correlation && (
                          <em>{combinationRule(a.correlation)}</em>
                        )}
                        {s.text}
                      </span>
                    </button>
                  </li>
                );
              })}
              {canAdd && b.dimension !== "event" && (
                <li>
                  <button
                    className={styles.add}
                    onClick={() => add(root, b.dimension)}
                  >
                    <Plus size={14} aria-hidden="true" /> {b.add}
                  </button>
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
