"use client";
import { useCallback, useEffect, useId, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Check,
  Layers3,
  RefreshCw,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";
import type { Arena } from "@/lib/domain";
import type { MarketRelationship } from "@/lib/relationships";
import type { DeskView, StrategyLegView } from "@/lib/desk-types";
import type { ExposureReport, StrategyQuote } from "@/lib/portfolio-types";
import type { LifecycleProof } from "@/lib/acceptance-types";
import { formatUsdc } from "@/lib/usdc";
import { RELATIONSHIP_LABELS } from "@/lib/relationship-types";
import {
  scenarioOutcome,
  scenarioPayout,
  relationshipExposure,
} from "@/lib/exposure-risk";
import styles from "./network-desk.module.css";
const localDate = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const when = (date: string) =>
  new Date(date).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const units = (value?: string) =>
  value === undefined ? "Unavailable" : formatUsdc(value).replace(/ USDC$/, "");
async function request<T>(url: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: data === undefined ? "GET" : "POST",
    cache: "no-store",
    headers:
      data === undefined ? undefined : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(45000),
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(
      result.error || "This request could not be completed. Try again.",
    );
  return result;
}
const transactionLabel = (leg: StrategyLegView) =>
  !leg.transaction
    ? "Not started"
    : {
        APPLIED: "Complete",
        PREPARED: "Awaiting approval",
        SIGNED: "Check submission",
        SUBMITTED: "Confirming",
        CONFIRMED: "Finish saving",
        FAILED: "Failed on-chain",
        CANCELLED: "Cancelled",
        EXPIRED: "Expired · review transaction",
      }[leg.transaction.status] || leg.transaction.status;
export function NetworkDesk({
  root,
  markets,
  relationships,
  userId,
  wallet,
}: {
  root: Arena;
  markets: Arena[];
  relationships: MarketRelationship[];
  userId?: string;
  wallet?: string;
}) {
  const [tab, setTab] = useState("Strategies"),
    [desk, setDesk] = useState<DeskView | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const [quotes, setQuotes] = useState<Record<string, StrategyQuote>>({}),
    [exposure, setExposure] = useState<ExposureReport | null>(null),
    [clock, setClock] = useState(Date.now);
  const [proof, setProof] = useState<LifecycleProof | null>(null),
    [proofMarket, setProofMarket] = useState(root.id);
  const id = useId(),
    eligible = markets.filter(
      (a) =>
        !a.sample && a.currency === "USDC" && a.members.includes(userId || ""),
    );
  const load = useCallback(
    async () =>
      setDesk(
        await request<DeskView>(
          `/api/desk?rootId=${encodeURIComponent(root.id)}`,
        ),
      ),
    [root.id],
  );
  useEffect(() => {
    if (userId && root.members.includes(userId)) {
      setDesk(null);
      load().catch((e) => setError(e.message));
    }
  }, [load, userId, root.members.join(",")]);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!userId || !root.members.includes(userId)) return;
    const refresh = () => {
      if (!document.hidden) load().catch((e) => setError(e.message));
    };
    window.addEventListener("sophia-workspace-revision", refresh);
    return () =>
      window.removeEventListener("sophia-workspace-revision", refresh);
  }, [load, userId, root.members.join(",")]);
  async function run(key: string, work: () => Promise<unknown>) {
    setBusy(key);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function command(action: string, data: Record<string, unknown>) {
    await request("/api/desk", { action, data });
    await load();
  }
  if (!userId || !root.members.includes(userId) || root.sample) return null;
  const tabs = [
    "Strategies",
    "Exposure",
    "Catalysts",
    "Updates",
    "On-chain proof",
  ];
  return (
    <section className={styles.desk} aria-label="Event trading desk">
      <header className={styles.header}>
        <div>
          <span className="eyebrow">YOUR EVENT DESK</span>
          <h2>One thesis. Every moving part.</h2>
          <p>
            Plan your positions, inspect shared assumptions, and follow what
            changes.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            className="icon-button"
            aria-label="Refresh event desk"
            disabled={!!busy}
            onClick={() => run("reload", load)}
          >
            <RefreshCw size={16} />
          </button>
          <button
            className="button secondary small"
            disabled={!!busy || !desk}
            aria-pressed={!!desk?.watch}
            onClick={() =>
              run("watch", () =>
                command("watch", { rootId: root.id, enabled: !desk?.watch }),
              )
            }
          >
            <Bell size={15} />
            {desk?.watch ? "Following" : "Follow event"}
          </button>
        </div>
      </header>
      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Trading desk tools"
      >
        {tabs.map((name, index) => (
          <button
            key={name}
            role="tab"
            id={`${id}-${index}`}
            aria-selected={tab === name}
            aria-controls={`${id}-panel`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (index + 1) % tabs.length
                  : e.key === "ArrowLeft"
                    ? (index + tabs.length - 1) % tabs.length
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? tabs.length - 1
                        : -1;
              if (next >= 0) {
                e.preventDefault();
                setTab(tabs[next]);
                document.getElementById(`${id}-${next}`)?.focus();
              }
            }}
          >
            {name}
            {name === "Updates" && !!desk?.alerts.length && (
              <span>{desk.unreadCount}</span>
            )}
          </button>
        ))}
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button
            className="text-link"
            disabled={!!busy}
            onClick={() => run("reload", load)}
          >
            Reload desk
          </button>
        </div>
      )}
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${tabs.indexOf(tab)}`}
        tabIndex={0}
        className={styles.body}
      >
        {!desk ? (
          <p className="muted">Loading your event desk…</p>
        ) : (
          <>
            {tab === "On-chain proof" && (
              <>
                <div className={styles.intro}>
                  <ShieldCheck size={20} />
                  <p>
                    Verify a real devnet lifecycle from exact transaction
                    messages and token balance changes. Unfunded markets and
                    mocked tests cannot pass these checks.
                  </p>
                </div>
                <label className="field">
                  Market to verify
                  <select
                    aria-label="Market to verify"
                    value={proofMarket}
                    onChange={(e) => {
                      setProofMarket(e.target.value);
                      setProof(null);
                    }}
                  >
                    {eligible.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="button secondary"
                  style={{ marginTop: 18 }}
                  disabled={!!busy}
                  onClick={() =>
                    run("proof", async () =>
                      setProof(
                        await request<LifecycleProof>(
                          `/api/acceptance?arenaId=${encodeURIComponent(proofMarket)}`,
                        ),
                      ),
                    )
                  }
                >
                  {busy === "proof"
                    ? "Verifying devnet receipts…"
                    : "Verify funded lifecycle"}
                  <ShieldCheck size={15} />
                </button>
                {proof && (
                  <div className={styles.proof}>
                    <h3>
                      {proof.complete
                        ? "Funded lifecycle verified."
                        : "Funded acceptance is still open."}
                    </h3>
                    <p>
                      Checked {when(proof.checkedAt)} · {proof.observedWallets}{" "}
                      observed wallets · {formatUsdc(proof.buyVolumeAtomic)}{" "}
                      verified app-recorded buy volume
                    </p>
                    {proof.gates.map((g) => (
                      <div className={styles.proofGate} key={g.name}>
                        <span
                          className={g.passed ? styles.passed : styles.pending}
                        >
                          {g.passed ? "Verified" : "Pending"}
                        </span>
                        <div>
                          <strong>{g.name}</strong>
                          <p>{g.detail}</p>
                        </div>
                      </div>
                    ))}
                    <div className={styles.proofReceipts}>
                      {proof.receipts.map((r) => (
                        <a
                          key={r.signature}
                          target="_blank"
                          rel="noreferrer"
                          href={`https://explorer.solana.com/tx/${r.signature}?cluster=devnet`}
                        >
                          {r.kind} · slot {r.slot}
                          <ArrowUpRight size={13} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                <p className={styles.note}>
                  Use the market’s Conviction tab to create and fund its pool,
                  launch trading, resolve with evidence, settle and claim. Each
                  transaction needs its own wallet approval. Two funding wallets
                  and an outside trader are required. This report sends no
                  transaction and does not claim mainnet usage or protocol-wide
                  fees.
                </p>
              </>
            )}
            {tab === "Strategies" && (
              <>
                <div className={styles.intro}>
                  <Layers3 size={20} />
                  <p>
                    Express a view across two to six markets. Each leg has its
                    own USDC allocation, quote and wallet approval. Completed
                    legs stay complete if another leg is interrupted.
                  </p>
                </div>
                {!desk.strategies.length && (
                  <div className={styles.empty}>
                    <h3>Build a view across the network.</h3>
                    <p>
                      Choose the outcomes you believe in and decide how much
                      USDC to allocate to each.
                    </p>
                  </div>
                )}
                {desk.strategies.map((strategy) => {
                  const quote = quotes[strategy.id],
                    fresh = quote && Date.parse(quote.expiresAt) > clock;
                  const complete = strategy.legs.filter(
                    (l) => l.transaction?.status === "APPLIED",
                  ).length;
                  return (
                    <article className={styles.strategy} key={strategy.id}>
                      <div className={styles.cardHeader}>
                        <div>
                          <span className="eyebrow">
                            {complete} / {strategy.legs.length} LEGS COMPLETE
                          </span>
                          <h3>{strategy.name}</h3>
                        </div>
                        <strong>
                          {strategy.legs
                            .reduce((n, l) => n + Number(l.amount), 0)
                            .toLocaleString()}{" "}
                          USDC
                        </strong>
                      </div>
                      <p>{strategy.thesis}</p>
                      <div className={styles.assumption}>
                        <ShieldCheck size={15} />
                        <span>
                          <strong>Reconsider this view if</strong>
                          {strategy.invalidation}
                        </span>
                      </div>
                      <ol className={styles.legs}>
                        {strategy.legs.map((leg, index) => {
                          const q = quote?.legs.find((q) => q.legId === leg.id),
                            t = leg.transaction,
                            done = t?.status === "APPLIED",
                            pending =
                              !!t &&
                              ["SIGNED", "SUBMITTED", "CONFIRMED"].includes(
                                t.status,
                              );
                          const retryable =
                            !!t &&
                            (["FAILED", "CANCELLED"].includes(t.status) ||
                              (t.status === "EXPIRED" && !t.signature));
                          return (
                            <li key={leg.id}>
                              <div className={styles.legTitle}>
                                <span className={styles.number}>
                                  {String(index + 1).padStart(2, "0")}
                                </span>
                                <div>
                                  <a href={`/arena/${leg.arenaId}`}>
                                    {
                                      markets.find((a) => a.id === leg.arenaId)
                                        ?.title
                                    }
                                    <ArrowUpRight size={13} />
                                  </a>
                                  <small>
                                    {leg.side} ·{" "}
                                    {leg.amount.replace(/\.?0+$/, "")} USDC ·{" "}
                                    {transactionLabel(leg)}
                                  </small>
                                </div>
                              </div>
                              {q?.status === "QUOTED" && !done && (
                                <div className={styles.quote}>
                                  <span>
                                    Est. {units(q.outputAtomic)} outcome tokens
                                  </span>
                                  <span>
                                    Min. {units(q.minimumOutputAtomic)} · 1%
                                    slippage
                                  </span>
                                  <span>
                                    Fee {units(q.feeAtomic)} USDC ·{" "}
                                    {q.impactPp?.toFixed(2)} pp price impact
                                    incl. fee
                                  </span>
                                </div>
                              )}
                              {q?.status === "UNAVAILABLE" && !done && (
                                <p className={styles.unavailable}>{q.error}</p>
                              )}
                              {t?.error && (
                                <p className={styles.unavailable}>{t.error}</p>
                              )}
                              <div className={styles.legActions}>
                                {done ? (
                                  <a
                                    className="text-link"
                                    href={`https://explorer.solana.com/tx/${t.signature}?cluster=devnet`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <Check size={14} />
                                    View confirmed trade
                                    <ArrowUpRight size={13} />
                                  </a>
                                ) : retryable ? (
                                  <button
                                    className="text-link"
                                    disabled={!!busy}
                                    onClick={() =>
                                      run(leg.id, () =>
                                        command("strategy-retry", {
                                          id: strategy.id,
                                          legId: leg.id,
                                        }),
                                      )
                                    }
                                  >
                                    Allow a new attempt
                                  </button>
                                ) : pending || t?.status === "EXPIRED" ? (
                                  <a className="text-link" href="/transactions">
                                    Check this transaction
                                    <ArrowUpRight size={13} />
                                  </a>
                                ) : (
                                  <button
                                    className="button secondary small"
                                    disabled={
                                      !!busy ||
                                      !wallet ||
                                      !fresh ||
                                      q?.status !== "QUOTED"
                                    }
                                    onClick={() =>
                                      run(leg.id, async () => {
                                        const { protocolAction } =
                                          await import("@/lib/wallet");
                                        try {
                                          await protocolAction(
                                            leg.side === "YES"
                                              ? "buy-yes"
                                              : "buy-no",
                                            "",
                                            undefined,
                                            leg.amount,
                                            undefined,
                                            wallet,
                                            {
                                              arenaId: leg.arenaId,
                                              layer: "event",
                                              strategy: {
                                                id: strategy.id,
                                                legId: leg.id,
                                                attempt: leg.attempt,
                                              },
                                            },
                                          );
                                        } finally {
                                          await load();
                                        }
                                      })
                                    }
                                  >
                                    {busy === leg.id
                                      ? "Checking transaction…"
                                      : `Review & sign leg ${index + 1}`}
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                      <div className={styles.cardFooter}>
                        <button
                          className="text-link"
                          disabled={!!busy || complete === strategy.legs.length}
                          onClick={() =>
                            run(strategy.id, async () => {
                              const q = await request<StrategyQuote>(
                                `/api/portfolio?strategyId=${encodeURIComponent(strategy.id)}`,
                              );
                              setQuotes((prev) => ({
                                ...prev,
                                [strategy.id]: q,
                              }));
                            })
                          }
                        >
                          <RefreshCw size={14} />
                          {busy === strategy.id
                            ? "Reading markets…"
                            : "Refresh live quotes"}
                        </button>
                        <span>
                          {quote
                            ? `${fresh ? "Quotes valid until" : "Quotes expired at"} ${when(quote.expiresAt)}`
                            : "Read current liquidity before signing"}
                        </span>
                      </div>
                      <p className={styles.note}>
                        Each trade is separate. Refreshing a quote does not sign
                        or spend. The final wallet review shows the current
                        minimum output and network fee.{" "}
                        {!wallet &&
                          "Connect your verified devnet wallet to trade."}
                      </p>
                    </article>
                  );
                })}
                {eligible.length >= 2 ? (
                  <StrategyComposer
                    markets={eligible}
                    busy={!!busy}
                    save={(data) =>
                      run("strategy-create", () =>
                        command("strategy-create", {
                          ...data,
                          rootId: root.id,
                        }),
                      )
                    }
                  />
                ) : (
                  <p className="fine-print">
                    Join at least two USDC markets in this network to create a
                    strategy.
                  </p>
                )}
              </>
            )}
            {tab === "Exposure" && (
              <>
                <div className={styles.intro}>
                  <ShieldCheck size={20} />
                  <p>
                    Read your wallet’s current outcome tokens and outstanding
                    pool commitments. Related positions can share one assumption
                    even when they sit in different markets.
                  </p>
                </div>
                <button
                  className="button secondary small"
                  disabled={!!busy || !wallet}
                  onClick={() =>
                    run("exposure", async () =>
                      setExposure(
                        await request<ExposureReport>(
                          `/api/portfolio?rootId=${encodeURIComponent(root.id)}`,
                        ),
                      ),
                    )
                  }
                >
                  <RefreshCw size={14} />
                  {busy === "exposure"
                    ? "Reading Solana…"
                    : "Read wallet exposure"}
                </button>
                {!wallet && (
                  <p className="fine-print">
                    Connect and verify your devnet wallet to read actual
                    positions.
                  </p>
                )}
                {exposure && (
                  <ExposureMap
                    markets={markets}
                    report={exposure}
                    root={root}
                    relationships={relationships}
                    catalysts={desk.catalysts}
                  />
                )}
              </>
            )}
            {tab === "Catalysts" && (
              <>
                <div className={styles.intro}>
                  <CalendarDays size={20} />
                  <p>
                    Keep decision windows, releases and actor responses on the
                    same timeline. Record what actually happened with a source
                    and occurrence time.
                  </p>
                </div>
                {desk.catalysts.length ? (
                  desk.catalysts.map((c) => (
                    <article className={styles.catalyst} key={c.id}>
                      <div className={styles.cardHeader}>
                        <div>
                          <span className="eyebrow">{c.actor}</span>
                          <h3>{c.title}</h3>
                        </div>
                        <span className={styles.status}>
                          {c.status === "UPCOMING" &&
                          Date.parse(c.dueAt) < clock
                            ? "Due · awaiting evidence"
                            : c.status.toLowerCase()}
                        </span>
                      </div>
                      <p>{c.expected}</p>
                      <div className={styles.meta}>
                        <span>Decision window: {when(c.dueAt)}</span>
                        {c.occurredAt && (
                          <span>Occurred: {when(c.occurredAt)}</span>
                        )}
                        <a href={c.sourceUrl} target="_blank" rel="noreferrer">
                          Source
                          <ArrowUpRight size={13} />
                        </a>
                      </div>
                      <div className={styles.marketTags}>
                        {c.arenaIds.map((arenaId) => (
                          <a key={arenaId} href={`/arena/${arenaId}`}>
                            {markets.find((a) => a.id === arenaId)?.title}
                          </a>
                        ))}
                      </div>
                      {c.status === "OCCURRED" && (
                        <div className={styles.movement}>
                          {c.movements.length ? (
                            c.movements.map((m) => (
                              <p key={m.arenaId}>
                                <strong>
                                  {m.changePp > 0 ? "+" : ""}
                                  {m.changePp} pp YES
                                </strong>{" "}
                                ·{" "}
                                {markets.find((a) => a.id === m.arenaId)?.title}
                                <small>
                                  {when(m.beforeAt)} → {when(m.afterAt)}
                                </small>
                              </p>
                            ))
                          ) : (
                            <p>
                              Price movement is unavailable until observations
                              from the same source bracket the occurrence time.
                            </p>
                          )}
                          <span>
                            Observed after this catalyst; this does not
                            establish causation.
                          </span>
                        </div>
                      )}
                      <details className={styles.disclosure}>
                        <summary>
                          Evidence & status history · {c.history.length}
                        </summary>
                        {c.history.map((h, i) => (
                          <div className={styles.history} key={i}>
                            <small>
                              {when(h.at)} · {h.status.toLowerCase()}
                            </small>
                            <p>{h.reason}</p>
                            <a
                              className="text-link"
                              href={h.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Review source
                              <ArrowUpRight size={12} />
                            </a>
                          </div>
                        ))}
                      </details>
                      {(c.createdBy === userId ||
                        root.creatorId === userId) && (
                        <CatalystReview
                          busy={!!busy}
                          save={(data) =>
                            run(c.id, () =>
                              command("catalyst-update", { ...data, id: c.id }),
                            )
                          }
                        />
                      )}
                    </article>
                  ))
                ) : (
                  <div className={styles.empty}>
                    <h3>Know what to watch next.</h3>
                    <p>
                      Add the dates, decisions and observable actions that could
                      change this thesis.
                    </p>
                  </div>
                )}
                <CatalystComposer
                  markets={eligible}
                  busy={!!busy}
                  save={(data) =>
                    run("catalyst-create", () =>
                      command("catalyst-create", { ...data, rootId: root.id }),
                    )
                  }
                />
              </>
            )}
            {tab === "Updates" && (
              <>
                <div className={styles.intro}>
                  <Bell size={20} />
                  <p>
                    {desk.watch
                      ? "Your in-app updates include relationship reviews, new evidence, catalyst changes and resolutions since your last review."
                      : "Follow this event to keep a personal record of new evidence and changing assumptions."}
                  </p>
                </div>
                {desk.watch && (
                  <div className={styles.cardFooter}>
                    <span>Last reviewed {when(desk.watch.seenAt)}</span>
                    <button
                      className="text-link"
                      disabled={!!busy || !desk.alerts.length}
                      onClick={() =>
                        run("read", () =>
                          command("mark-read", {
                            rootId: root.id,
                            through: desk.asOf,
                            boundaryIds: desk.boundaryIds,
                          }),
                        )
                      }
                    >
                      Mark all updates reviewed
                      <Check size={14} />
                    </button>
                  </div>
                )}
                {desk.alerts.map((alert) => (
                  <article className={styles.alert} key={alert.id}>
                    <span className="eyebrow">
                      {alert.kind} · {when(alert.at)}
                    </span>
                    <h3>{alert.title}</h3>
                    <p>{alert.detail}</p>
                    <a href={`/arena/${alert.arenaId}`} className="text-link">
                      Open market
                      <ArrowUpRight size={13} />
                    </a>
                  </article>
                ))}
                {desk.watch && !desk.alerts.length && (
                  <div className={styles.empty}>
                    <Check size={22} />
                    <h3>You’re up to date.</h3>
                    <p>
                      New evidence and relationship changes will appear here.
                    </p>
                  </div>
                )}
                <div className={styles.deadlines}>
                  <h3>Coming into view</h3>
                  {markets
                    .filter(
                      (a) => !a.resolution && Date.parse(a.deadline) > clock,
                    )
                    .sort((a, b) => a.deadline.localeCompare(b.deadline))
                    .slice(0, 5)
                    .map((a) => (
                      <a key={a.id} href={`/arena/${a.id}`}>
                        <span>{a.title}</span>
                        <small>{when(a.deadline)}</small>
                        <ArrowUpRight size={13} />
                      </a>
                    ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
function StrategyComposer({
  markets,
  busy,
  save,
}: {
  markets: Arena[];
  busy: boolean;
  save: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [count, setCount] = useState(2);
  return (
    <details className={styles.composer}>
      <summary>
        <Layers3 size={16} />
        Build a multi-market strategy
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save({
            name: f.get("name"),
            thesis: f.get("thesis"),
            invalidation: f.get("invalidation"),
            legs: Array.from({ length: count }, (_, i) => ({
              arenaId: f.get(`market-${i}`),
              side: f.get(`side-${i}`),
              amount: f.get(`amount-${i}`),
            })),
          });
        }}
      >
        <label className="field">
          Strategy name
          <input
            name="name"
            required
            minLength={3}
            maxLength={100}
            placeholder="The rate-cut thesis"
          />
        </label>
        <label className="field">
          Your thesis
          <textarea
            name="thesis"
            required
            minLength={20}
            maxLength={2000}
            rows={3}
            placeholder="What connects these outcomes, and why do you expect them?"
          />
        </label>
        {Array.from({ length: count }, (_, i) => (
          <fieldset key={i} className={styles.legForm}>
            <legend>Leg {i + 1}</legend>
            <label className="field">
              Market
              <select
                aria-label={`Leg ${i + 1} market`}
                name={`market-${i}`}
                defaultValue={markets[i]?.id}
                required
              >
                {markets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              <label className="field">
                Outcome
                <select aria-label={`Leg ${i + 1} outcome`} name={`side-${i}`}>
                  <option value="YES">YES</option>
                  <option value="NO">NO</option>
                </select>
              </label>
              <label className="field">
                USDC allocation
                <input
                  aria-label={`Leg ${i + 1} USDC allocation`}
                  name={`amount-${i}`}
                  type="number"
                  inputMode="decimal"
                  required
                  min="1"
                  max="1000"
                  step="0.000001"
                  defaultValue="1"
                />
              </label>
            </div>
          </fieldset>
        ))}
        <div className={styles.meta}>
          {count < Math.min(6, markets.length) && (
            <button
              type="button"
              className="text-link"
              onClick={() => setCount(count + 1)}
            >
              Add another leg
            </button>
          )}
          {count > 2 && (
            <button
              type="button"
              className="text-link"
              onClick={() => setCount(count - 1)}
            >
              Remove last leg
            </button>
          )}
        </div>
        <label className="field">
          What would invalidate this thesis?
          <textarea
            name="invalidation"
            required
            minLength={15}
            maxLength={2000}
            rows={2}
          />
        </label>
        <button className="button" disabled={busy}>
          Save strategy
        </button>
        <p className={styles.note}>
          Private to your profile. Saving allocates no funds. Each leg is
          reviewed and signed separately when liquidity is available.
        </p>
      </form>
    </details>
  );
}
function CatalystComposer({
  markets,
  busy,
  save,
}: {
  markets: Arena[];
  busy: boolean;
  save: (data: Record<string, unknown>) => Promise<void>;
}) {
  return (
    <details className={styles.composer}>
      <summary>
        <CalendarDays size={16} />
        Add a catalyst to watch
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save({
            title: f.get("title"),
            actor: f.get("actor"),
            expected: f.get("expected"),
            dueAt: new Date(String(f.get("dueAt"))).toISOString(),
            sourceUrl: f.get("sourceUrl"),
            arenaIds: f.getAll("arenaIds"),
          });
        }}
      >
        <label className="field">
          Catalyst title
          <input
            name="title"
            required
            minLength={5}
            maxLength={160}
            placeholder="Federal Reserve rate decision"
          />
        </label>
        <div className="form-grid">
          <label className="field">
            Actor or institution
            <input
              name="actor"
              required
              minLength={2}
              maxLength={100}
              placeholder="Federal Reserve"
            />
          </label>
          <label className="field">
            Expected decision time
            <input
              type="datetime-local"
              name="dueAt"
              defaultValue={localDate(new Date(Date.now() + 86400000))}
              required
            />
          </label>
        </div>
        <label className="field">
          What should we watch for?
          <textarea
            name="expected"
            required
            minLength={15}
            maxLength={2000}
            rows={3}
          />
        </label>
        <label className="field">
          Official source URL
          <input type="url" name="sourceUrl" required placeholder="https://…" />
        </label>
        <fieldset className={styles.marketChecklist}>
          <legend>Affected markets · choose up to eight</legend>
          {markets.map((a) => (
            <label key={a.id}>
              <input type="checkbox" name="arenaIds" value={a.id} />
              {a.title}
            </label>
          ))}
        </fieldset>
        <button className="button" disabled={busy}>
          Add catalyst
        </button>
      </form>
    </details>
  );
}
function CatalystReview({
  busy,
  save,
}: {
  busy: boolean;
  save: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [status, setStatus] = useState("OCCURRED");
  return (
    <details className={styles.disclosure}>
      <summary>Record a catalyst update</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save({
            status,
            reason: f.get("reason"),
            sourceUrl: f.get("sourceUrl"),
            ...(status === "OCCURRED"
              ? {
                  occurredAt: new Date(
                    String(f.get("occurredAt")),
                  ).toISOString(),
                }
              : {}),
          });
        }}
      >
        <label className="field">
          Catalyst status
          <select
            name="status"
            aria-label="Catalyst status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="OCCURRED">Occurred · supported by evidence</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="UPCOMING">Still upcoming</option>
          </select>
        </label>
        {status === "OCCURRED" && (
          <label className="field">
            Actual occurrence time
            <input
              type="datetime-local"
              name="occurredAt"
              defaultValue={localDate()}
              required
            />
          </label>
        )}
        <label className="field">
          What happened?
          <textarea
            name="reason"
            minLength={15}
            maxLength={2000}
            required
            rows={2}
          />
        </label>
        <label className="field">
          Update source URL
          <input name="sourceUrl" type="url" required />
        </label>
        <button className="button secondary small" disabled={busy}>
          Record update
        </button>
      </form>
    </details>
  );
}
function ExposureMap({
  markets,
  report,
  root,
  relationships,
  catalysts,
}: {
  markets: Arena[];
  report: ExposureReport;
  root: Arena;
  relationships: MarketRelationship[];
  catalysts: DeskView["catalysts"];
}) {
  const [scenarios, setScenarios] = useState<Record<string, "YES" | "NO">>({});
  const holdings = report.rows.filter(
    (r) =>
      r.status === "READ" &&
      [r.yesTokens, r.noTokens, r.yesCommitted, r.noCommitted].some(
        (v) => BigInt(v || "0") > 0n,
      ),
  );
  const exposed = new Set(holdings.map((r) => r.arenaId)),
    connections = relationships.filter(
      (r) =>
        r.rootId === root.id &&
        exposed.has(r.sourceId) &&
        exposed.has(r.targetId),
    );
  const payout = scenarioPayout(report, markets, scenarios);
  const extraScenarioIds = [
    ...new Set([
      root.id,
      ...holdings.flatMap(
        (row) =>
          markets
            .find((a) => a.id === row.arenaId)
            ?.correlation?.legs.map((l) => l.arenaId) || [],
      ),
    ]),
  ].filter(
    (id) => !holdings.some((r) => r.arenaId === id && r.layer === "event"),
  );
  return (
    <div className={styles.exposure}>
      <div className={styles.cardFooter}>
        <span>Confirmed-account read · {when(report.asOf)}</span>
        <span>
          {report.complete
            ? "All network pools read"
            : "Incomplete · do not treat as full exposure"}
        </span>
      </div>
      <div className={styles.exposureSummary}>
        <div>
          <span>Common event</span>
          <strong>{root.title}</strong>
        </div>
        <div>
          <span>Markets with holdings</span>
          <strong>{exposed.size}</strong>
        </div>
        <div>
          <span>Shared relationships</span>
          <strong>{connections.length}</strong>
        </div>
      </div>
      {!holdings.length && (
        <div className={styles.empty}>
          <h3>
            {report.complete
              ? "No current holdings in this network."
              : "No holdings verified in this read."}
          </h3>
          <p>Historical deposits are not treated as current balances.</p>
        </div>
      )}
      {report.rows
        .filter((r) => r.status === "UNAVAILABLE")
        .map((r) => (
          <p key={`${r.arenaId}:${r.layer}`} className={styles.unavailable}>
            {r.title} · {r.layer}: {r.error}
          </p>
        ))}
      {holdings.length > 0 && (
        <>
          <h3>If your thesis changes</h3>
          <p className={styles.note}>
            Choose an outcome for each position. Setting the central event to NO
            does not automatically determine its consequences. These are
            scenario inputs, not predictions.
          </p>
          <div className={styles.holdings}>
            {extraScenarioIds.map((id) => (
              <label className="field" key={id}>
                Scenario: {markets.find((a) => a.id === id)?.title}
                <select
                  aria-label={`Scenario input for ${markets.find((a) => a.id === id)?.title}`}
                  value={
                    report.rows.find(
                      (r) => r.arenaId === id && r.layer === "event",
                    )?.resolvedSide ||
                    scenarios[`${id}:event`] ||
                    "NO"
                  }
                  disabled={
                    !!report.rows.find(
                      (r) => r.arenaId === id && r.layer === "event",
                    )?.resolvedSide
                  }
                  onChange={(e) =>
                    setScenarios((prev) => ({
                      ...prev,
                      [`${id}:event`]: e.target.value as "YES" | "NO",
                    }))
                  }
                >
                  <option value="NO">NO</option>
                  <option value="YES">YES</option>
                </select>
              </label>
            ))}
            {holdings.map((row) => (
              <article key={`${row.arenaId}:${row.layer}`}>
                <a href={`/arena/${row.arenaId}`}>
                  {row.title}
                  <ArrowUpRight size={13} />
                </a>
                <small>
                  {row.layer === "sophia"
                    ? "Reaction pool · YES = UP / NO = DOWN"
                    : "Event pool"}{" "}
                  · slot {row.slot}
                </small>
                <dl>
                  <div>
                    <dt>YES tokens</dt>
                    <dd>{units(row.yesTokens)}</dd>
                  </div>
                  <div>
                    <dt>NO tokens</dt>
                    <dd>{units(row.noTokens)}</dd>
                  </div>
                  <div>
                    <dt>YES pool stake</dt>
                    <dd>{units(row.yesCommitted)} USDC</dd>
                  </div>
                  <div>
                    <dt>NO pool stake</dt>
                    <dd>{units(row.noCommitted)} USDC</dd>
                  </div>
                </dl>
                <label className="field">
                  Scenario outcome
                  <select
                    aria-label={`Scenario outcome for ${row.title} ${row.layer}`}
                    value={
                      scenarioOutcome(
                        row.arenaId,
                        row.layer,
                        report,
                        markets,
                        scenarios,
                      ) || "NO"
                    }
                    disabled={
                      !!row.resolvedSide ||
                      (row.layer === "event" &&
                        !!markets.find((a) => a.id === row.arenaId)
                          ?.correlation)
                    }
                    onChange={(e) =>
                      setScenarios((prev) => ({
                        ...prev,
                        [`${row.arenaId}:${row.layer}`]: e.target.value as
                          "YES" | "NO",
                      }))
                    }
                  >
                    <option value="NO">NO</option>
                    <option value="YES">YES</option>
                  </select>
                </label>
              </article>
            ))}
          </div>
          <div className={styles.scenario}>
            <span>Gross outcome-token payout for verified positions</span>
            <strong>{formatUsdc(payout.atomic)}</strong>
            <p>
              Winning outcome tokens pay 1 USDC each. This excludes pooled-stake
              claims, fees, cost basis and P&amp;L. Pool claims depend on actual
              protocol settlement.
            </p>
            <p>
              Combination outcomes follow their saved AND/OR rules.{" "}
              {payout.excluded.length > 0 &&
                `${payout.excluded.length} unavailable, disputed or voided combination(s) are excluded.`}
            </p>
          </div>
        </>
      )}
      {connections.map((r) => (
        <div className={styles.assumption} key={r.id}>
          <ShieldCheck size={15} />
          <span>
            <strong>
              {relationshipExposure(report.rows, r)}
              <br />
              {RELATIONSHIP_LABELS[r.type]} · {r.status.toLowerCase()} ·{" "}
              {r.direction}
            </strong>
            {r.condition}
            <small>Reconsider if: {r.invalidation}</small>
          </span>
        </div>
      ))}
      {catalysts
        .filter((c) => c.arenaIds.some((id) => exposed.has(id)))
        .map((c) => (
          <div className={styles.actor} key={c.id}>
            <span>Shared actor / catalyst</span>
            <strong>
              {c.actor} · {c.title}
            </strong>
            <small>
              {c.arenaIds.filter((id) => exposed.has(id)).length} held markets ·{" "}
              {when(c.dueAt)}
            </small>
          </div>
        ))}
    </div>
  );
}
