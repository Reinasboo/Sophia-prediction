"use client";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import type { Arena } from "@/lib/domain";
import {
  networkMembers,
  networkRoot,
  type MarketDimension,
} from "@/lib/market-network";
import styles from "./network-hero.module.css";
import { HeroArt } from "./hero-art";

/** The spotlight moves to the next network every five minutes, in step for every visitor. */
export const SPOTLIGHT_MS = 5 * 60 * 1000;

const BRANCHES: {
  dimension: MarketDimension;
  question: string;
  add: string;
}[] = [
  { dimension: "event", question: "What else happens?", add: "Add an outcome" },
  { dimension: "action", question: "Who responds?", add: "Add a response" },
  {
    dimension: "consequence",
    question: "What moves?",
    add: "Add a consequence",
  },
  {
    dimension: "correlation",
    question: "What happens together?",
    add: "Add a combination",
  },
];

const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

/** Plain-language market state, derived only from recorded app and chain fields. */
export function marketState(a: Arena, now = Date.now()) {
  if (a.resolution)
    return { text: `Resolved ${a.resolution.side}`, tone: "done" };
  if (a.stage === "VOIDED") return { text: "Voided", tone: "done" };
  if (a.marketAddress && Date.parse(a.deadline) > now)
    return a.crowd === undefined
      ? { text: "Trading", tone: "live" }
      : { text: `${Math.round(a.crowd)}% YES`, tone: "live" };
  if (Date.parse(a.deadline) <= now)
    return { text: "Awaiting result", tone: "quiet" };
  if (a.vaultAddress && Date.parse(a.commitDeadline) > now)
    return { text: "Funding open", tone: "open" };
  if (a.vaultAddress) return { text: "Awaiting launch", tone: "quiet" };
  return { text: "Needs a USDC pool", tone: "quiet" };
}

function combinationRule(c: NonNullable<Arena["correlation"]>) {
  const n = c.legs.length;
  if (c.operator === "ALL")
    return n === 2 ? "Both must happen." : `All ${n} must happen.`;
  return n === 2 ? "Either can happen." : `Any of ${n} can happen.`;
}

/**
 * Networks that can hold the spotlight: real networks with connected markets, open ones
 * first (soonest deadline first), then any that have closed. At most eight rotate.
 */
export function spotlightNetworks(arenas: Arena[], now = Date.now()) {
  return arenas
    .filter((a) => !a.parentArenaId && !a.sample)
    .map((root) => ({ root, members: networkMembers(root, arenas) }))
    .filter((n) => n.members.length > 1)
    .sort((a, b) => {
      const openA = Date.parse(a.root.deadline) > now && !a.root.resolution,
        openB = Date.parse(b.root.deadline) > now && !b.root.resolution;
      if (openA !== openB) return openA ? -1 : 1;
      return Date.parse(a.root.deadline) - Date.parse(b.root.deadline);
    })
    .slice(0, 8);
}

/** The network in the spotlight right now, or undefined when none has branches. */
export function featuredNetwork(arenas: Arena[], now = Date.now()) {
  const list = spotlightNetworks(arenas, now);
  return list.length
    ? list[Math.floor(now / SPOTLIGHT_MS) % list.length]
    : undefined;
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
  const [now, setNow] = useState(() => Date.now());
  const [pinned, setPinned] = useState<{ slot: number; id: string } | null>(
    null,
  );
  useEffect(() => {
    // Wake exactly at the next five-minute boundary so the change lands on time.
    const wait = SPOTLIGHT_MS - (Date.now() % SPOTLIGHT_MS) + 50;
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [now]);
  const slot = Math.floor(now / SPOTLIGHT_MS);
  const list = spotlightNetworks(arenas, now);
  if (!list.length) return null;
  const choice =
    pinned?.slot === slot
      ? list.find((n) => n.root.id === pinned.id)
      : undefined;
  const index = choice ? list.indexOf(choice) : slot % list.length;
  const { root, members } = list[index];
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
  const remaining = SPOTLIGHT_MS - (now % SPOTLIGHT_MS);
  return (
    <section className={styles.hero} aria-labelledby="network-hero-title">
      <div className={styles.meta}>
        <span>
          In the spotlight: an event network with {connected} connected{" "}
          {connected === 1 ? "market" : "markets"}
        </span>
        <button className={styles.all} onClick={openNetworks}>
          See every network
        </button>
      </div>
      {list.length > 1 && (
        <div className={styles.rotation}>
          <div
            className={styles.dots}
            role="group"
            aria-label="Choose the network in the spotlight"
          >
            {list.map((n, i) => (
              <button
                key={n.root.id}
                className={i === index ? styles.dotActive : styles.dot}
                aria-label={`Show ${n.root.title}`}
                aria-pressed={i === index}
                onClick={() => setPinned({ slot, id: n.root.id })}
              />
            ))}
          </div>
          <span className={styles.next}>
            {index + 1} of {list.length}. The spotlight moves every five
            minutes.
          </span>
          <span
            key={`${slot}`}
            className={styles.timer}
            aria-hidden="true"
            style={
              {
                animationDuration: `${remaining}ms`,
                animationDelay: `-${SPOTLIGHT_MS - remaining}ms`,
              } as React.CSSProperties
            }
          />
        </div>
      )}
      <div className={styles.lead} key={root.id}>
        <div className={styles.copy}>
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
        </div>
        <div className={styles.art}>
          <HeroArt root={root} members={members} now={now} />
        </div>
      </div>
      <div
        key={`tree-${root.id}`}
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
