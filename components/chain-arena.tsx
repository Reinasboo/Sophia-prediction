"use client";
import { formatDateTime } from "@/lib/format";
import { useState, useEffect } from "react";
import { ArrowUpRight, RefreshCw, Wallet } from "lucide-react";
import type { Arena, Profile } from "@/lib/domain";
import { formatUsdc } from "@/lib/usdc";
import { poolLifecycle } from "@/lib/pool-lifecycle";
import { PoolActivity } from "./pool-activity";

type ChainState = {
  yesAtomic: string;
  noAtomic: string;
  minimumAtomic: string;
  launched: boolean;
  refunding?: boolean;
  settled: boolean;
  voided: boolean;
  voidEligibleAt?: number;
  commitEndTs: number;
  marketEndTs: number;
  market?: {
    price: number;
    resolved: boolean;
    winner: string | null;
    address: string;
  };
};
export function ChainArena({
  arena,
  user,
  walletConnected,
  connectWallet,
  refresh,
  notify,
  fail,
  layer = "event",
}: {
  arena: Arena;
  user: Profile;
  walletConnected: boolean;
  connectWallet: () => Promise<void>;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  fail: (s: string) => void;
  layer?: "event" | "sophia";
}) {
  const [busy, setBusy] = useState(false),
    [chain, setChain] = useState<ChainState | null>(null);
  const [clock, setClock] = useState(Date.now),
    [amount, setAmount] = useState("1");
  const pool = layer === "event" ? arena : arena.sophia;
  const vault = pool?.vaultAddress,
    market = pool?.marketAddress;
  const commitDurationSecs =
    layer === "event"
      ? Math.floor((Date.parse(arena.commitDeadline) - clock) / 1000)
      : 180;
  const marketDurationSecs =
    layer === "event"
      ? Math.floor(
          (Date.parse(arena.deadline) - Date.parse(arena.commitDeadline)) /
            1000,
        )
      : arena.window;
  const poolSetupIssue =
    commitDurationSecs < 60
      ? "Pool funding needs at least one minute. Update the prediction close time before setting up this pool."
      : commitDurationSecs > 7 * 24 * 60 * 60
        ? "This pool’s funding window is longer than PREDICT allows. Set predictions to close within seven days, then set up the pool."
        : marketDurationSecs < 600
          ? "Allow at least ten minutes between predictions closing and the event deadline."
          : marketDurationSecs > 30 * 24 * 60 * 60
            ? "This market would run longer than PREDICT allows. Set its event deadline within 30 days after funding closes."
            : "";
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (vault) void run("read");
  }, [vault, market, pool?.transactions?.length]);
  async function run(kind: string) {
    setBusy(true);
    try {
      if (kind === "read") {
        const r = await fetch("/api/chain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "read", arenaId: arena.id, layer }),
        });
        const j = await r.json();
        if (!r.ok) throw Error(j.error);
        setChain(j);
        return;
      }
      const { protocolAction } = await import("@/lib/wallet");
      const trading =
        kind.startsWith("buy-") || kind.startsWith("sell-") || kind === "claim";
      const config =
        kind === "create-vault"
          ? {
              name:
                layer === "event"
                  ? `Sophia ${arena.id}`
                  : `Sophia reaction ${arena.id}`,
              commitDurationSecs:
                layer === "event"
                  ? Math.floor(
                      (Date.parse(arena.commitDeadline) - Date.now()) / 1000,
                    )
                  : 180,
              marketDurationSecs:
                layer === "event"
                  ? Math.floor(
                      (Date.parse(arena.deadline) -
                        Date.parse(arena.commitDeadline)) /
                        1000,
                    )
                  : arena.window,
            }
          : undefined;
      if (config && poolSetupIssue) throw Error(poolSetupIssue);
      const recoveryKey = `sophia:pool:${user.id}:${arena.id}:${layer}`;
      const saved =
        kind === "create-vault" ? localStorage.getItem(recoveryKey) : null;
      const result = saved
        ? JSON.parse(saved)
        : await protocolAction(
            kind,
            trading ? market || "" : vault || "",
            config,
            amount,
            kind === "create-vault"
              ? (submitted) =>
                  localStorage.setItem(recoveryKey, JSON.stringify(submitted))
              : undefined,
            user.wallet,
            { arenaId: arena.id, layer },
          );
      if (kind === "create-vault")
        localStorage.setItem(recoveryKey, JSON.stringify(result));
      const r = await fetch("/api/chain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: kind === "create-vault" ? "attach" : "sync",
          arenaId: arena.id,
          layer,
          vaultAddress: kind === "create-vault" ? result.vaultPda : vault,
          signature: result.signature,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (kind === "create-vault") localStorage.removeItem(recoveryKey);
      setChain(j);
      await refresh();
      notify("USDC pool verified on Solana devnet");
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (arena.currency !== "USDC")
    return (
      <section className="panel">
        <div className="eyebrow">Historical market</div>
        <h3>This market is archived for participation.</h3>
        <p className="muted">
          Create a new USDC market to make funded predictions. Earlier records
          retain their original scores and have no USDC value.
        </p>
      </section>
    );
  const funded = chain ? BigInt(chain.yesAtomic) + BigInt(chain.noAtomic) : 0n;
  const canLaunch = !!chain && poolLifecycle(chain, clock).canLaunch;
  const lifecycle = chain ? poolLifecycle(chain, clock) : null;
  const active = !!lifecycle?.canTrade;
  const creator = user.id === arena.creatorId;
  const action = (kind: string, label: string, disabled = false) => (
    <button
      type="button"
      key={kind}
      className="button secondary small"
      disabled={busy || disabled || !walletConnected || !user.wallet}
      onClick={() => run(kind)}
    >
      {label}
    </button>
  );
  return (
    <section className="panel chain-arena">
      <div className="section-heading">
        <div>
          <div className="eyebrow">USDC on Solana devnet</div>
          <h2>{layer === "sophia" ? "Reaction pool" : "Event market"}</h2>
        </div>
        <span className="stage-pill">
          {!vault ? "Needs a USDC pool" : lifecycle?.label || "Checking pool"}
        </span>
      </div>
      <p className="muted">
        {layer === "sophia"
          ? "A separate USDC pool for the price reaction. UP is YES; DOWN is NO. Predictions close before the measurement starts."
          : "Back your prediction with USDC. Stakes set the opening odds, and the winning side shares the settled pool."}
      </p>
      {!walletConnected ? (
        <div className="notice wallet-required">
          <Wallet size={17} />
          <span>
            {user.wallet
              ? "Reconnect your wallet to approve USDC transactions."
              : "Connect a devnet wallet to approve USDC transactions."}
          </span>
          <button
            type="button"
            className="button secondary small"
            onClick={() => void connectWallet()}
          >
            Connect wallet
          </button>
        </div>
      ) : !vault ? (
        <>
          <TestFunds notify={notify} fail={fail} />
          {creator ? (
            action(
              "create-vault",
              "Set up USDC pool",
              !!poolSetupIssue,
            )
          ) : (
            <p className="fine-print">
              The creator needs to set up the USDC pool before predictions open.
            </p>
          )}
          {!vault && creator && poolSetupIssue && (
            <p className="fine-print" role="status">
              {poolSetupIssue}
            </p>
          )}
        </>
      ) : (
        <>
          {!market && <TestFunds notify={notify} fail={fail} />}
          <div className="data-row">
            <span>Pool funding</span>
            <strong>
              {chain ? formatUsdc(funded.toString()) : "Awaiting verification"}
            </strong>
          </div>
          {chain && (
            <>
              <div className="data-row">
                <span>Minimum to launch</span>
                <strong>{formatUsdc(chain.minimumAtomic)}</strong>
              </div>
              <div className="data-row">
                <span>YES funding</span>
                <strong>{formatUsdc(chain.yesAtomic)}</strong>
              </div>
              <div className="data-row">
                <span>NO funding</span>
                <strong>{formatUsdc(chain.noAtomic)}</strong>
              </div>
              <div className="data-row">
                <span>Funding closes</span>
                <strong>
                  {formatDateTime(chain.commitEndTs * 1000)}
                </strong>
              </div>
              {creator &&
                !market &&
                !chain.launched &&
                clock < chain.commitEndTs * 1000 && (
                  <div className="seed-liquidity">
                    <strong>Opening liquidity</strong>
                    <p className="fine-print">
                      Commit the same amount to YES and NO so the pool can launch
                      near even odds without waiting for both sides to fill. A seed
                      is not a prediction.
                    </p>
                    <label className="field">
                      USDC on each side
                      <select value={amount} onChange={(e) => setAmount(e.target.value)}>
                        {[1, 2, 5, 10, 25].map((n) => (
                          <option key={n} value={n}>
                            {n} USDC
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="button secondary small"
                      disabled={busy || !walletConnected || !user.wallet}
                      onClick={async () => {
                        if (await run("seed-yes")) await run("seed-no");
                      }}
                    >
                      Seed both sides
                    </button>
                  </div>
                )}
              {chain.market && (
                <div className="data-row">
                  <span>YES market price</span>
                  <strong>{(chain.market.price * 100).toFixed(1)}%</strong>
                </div>
              )}
            </>
          )}
          <div className="protocol-buttons">
            <button
              type="button"
              className="button secondary small"
              disabled={busy}
              onClick={() => run("read")}
            >
              <RefreshCw size={14} />
              Refresh pool
            </button>
            {!market &&
              creator &&
              action("launch", "Launch trading", !canLaunch)}
            {chain?.market?.resolved &&
              !chain.settled &&
              !chain.voided &&
              action("settle-pool", "Prepare USDC payouts")}
            {lifecycle?.canClaim &&
              action(
                "claim-bet",
                chain?.voided ? "Claim USDC refund" : "Claim USDC payout",
              )}
            {lifecycle?.canRefund &&
              action("refund", "Claim eligible funding refund")}
            {market &&
              chain?.voidEligibleAt &&
              !chain.market?.resolved &&
              !chain.voided &&
              action("void-pool", "Void overdue pool", !lifecycle?.canVoid)}
            {layer === "sophia" &&
              creator &&
              arena.sophia?.result &&
              arena.sophia.result !== "VOID" &&
              market &&
              !chain?.market?.resolved &&
              action(
                arena.sophia.result === "UP" ? "resolve-yes" : "resolve-no",
                `Confirm ${arena.sophia.result} on-chain`,
              )}
          </div>
          {!market && (
            <p className="fine-print">
              {!chain
                ? "Refresh to check launch eligibility."
                : lifecycle?.launchHelp}
            </p>
          )}
          {market && (
            <details className="market-launch-guide" open>
              <summary>Trade YES and NO</summary>
              <label className="field">
                Trade amount
                <select
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                >
                  {[1, 5, 10, 25].map((n) => (
                    <option key={n} value={n}>
                      {n} USDC / outcome tokens
                    </option>
                  ))}
                </select>
              </label>
              <div className="protocol-buttons">
                {action("buy-yes", `Buy YES · ${amount} USDC`, !active)}
                {action("buy-no", `Buy NO · ${amount} USDC`, !active)}
                {action("sell-yes", `Sell ${amount} YES`, !active)}
                {action("sell-no", `Sell ${amount} NO`, !active)}
                {action(
                  "claim",
                  "Redeem winning outcome tokens",
                  !chain?.market?.resolved,
                )}
              </div>
              <p className="fine-print">
                Trades include the protocol fee and a 1% slippage limit. Bets
                and outcome tokens have separate claims. If an unresolved market
                is voided, single-sided outcome tokens have no refund;
                committers can claim pro-rata pool refunds.
              </p>
            </details>
          )}
          <a
            className="text-link"
            href={`https://explorer.solana.com/address/${vault}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
          >
            View USDC pool <ArrowUpRight size={14} />
          </a>
        </>
      )}
      {busy && (
        <p className="muted" role="status">
          Checking the pool or waiting for wallet approval…
        </p>
      )}
      <details className="market-launch-guide">
        <summary>Funding, payouts and visibility</summary>
        <p className="fine-print">
          Minimum funding: 2 USDC. Half of the initial pool is offered as
          trading liquidity, subject to the protocol’s cap. The creator resolves
          the event with evidence; winning committers split the settled pool in
          proportion to their winning stakes. No fixed return is promised.
          Unresolved pools can be voided five minutes after the market deadline;
          refunds require a wallet claim.
        </p>
        <p className="fine-print">
          {arena.visibility === "public"
            ? "Public markets appear in Discover after their on-chain launch is verified."
            : "This market remains invite-only. On-chain transactions and market addresses are public."}
        </p>
        <p className="fine-print">
          Test USDC has no real value. Wallet transactions require devnet SOL
          for fees and account rent. Accuracy scores are independent of the
          amount committed.
        </p>
        {(pool?.transactions || []).map((t) => (
          <a
            key={t.signature}
            className="transaction-link"
            href={`https://explorer.solana.com/tx/${t.signature}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
          >
            {t.kind} · {t.signature.slice(0, 12)}… <ArrowUpRight size={12} />
          </a>
        ))}
      </details>
      {vault && <PoolActivity arenaId={arena.id} refresh={chain} />}
    </section>
  );
}

/** Devnet test funds for the verified wallet, so anyone invited from a chat can take part. */
function TestFunds({
  notify,
  fail,
}: {
  notify: (s: string) => void;
  fail: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <p className="fine-print test-funds">
      Need test USDC?{" "}
      <button
        type="button"
        className="text-link"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fetch("/api/wallet/faucet", { method: "POST" });
            const j = await r.json();
            if (!r.ok) throw Error(j.error);
            notify(
              `${j.amount.toLocaleString("en-US")} test USDC${j.sol ? " and devnet SOL for fees" : ""} sent to your wallet. It has no real value.`,
            );
          } catch (e) {
            fail((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Requesting…" : "Get test funds"}
      </button>
    </p>
  );
}
