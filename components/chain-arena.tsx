"use client";
import { useState } from "react";
import { Layers3, ExternalLink, RefreshCw, Wallet } from "lucide-react";
import type { Arena, Profile } from "@/lib/domain";
type ChainState = {
  yesAtomic: string;
  noAtomic: string;
  launched: boolean;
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
  refresh,
  notify,
  fail,
}: {
  arena: Arena;
  user: Profile;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  fail: (s: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [chain, setChain] = useState<ChainState | null>(null);
  async function run(kind: string) {
    setBusy(true);
    try {
      if (kind === "read") {
        const r = await fetch("/api/chain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "read", arenaId: arena.id }),
        });
        const j = await r.json();
        if (!r.ok) throw Error(j.error);
        setChain(j);
        return;
      }
      const { protocolAction } = await import("@/lib/wallet");
      const result = await protocolAction(
        kind,
        kind.includes("buy") ||
          kind.includes("sell") ||
          kind === "claim" ||
          kind.startsWith("resolve-")
          ? arena.marketAddress || ""
          : arena.vaultAddress || "",
        kind === "create-vault"
          ? {
              name: `Sophia ${arena.id}`,
              commitDurationSecs: Math.max(
                60,
                Math.floor(
                  (Date.parse(arena.commitDeadline) - Date.now()) / 1000,
                ),
              ),
              marketDurationSecs: Math.max(
                300,
                Math.floor(
                  (Date.parse(arena.deadline) -
                    Date.parse(arena.commitDeadline)) /
                    1000,
                ),
              ),
            }
          : undefined,
      );
      const vaultAddress =
        kind === "create-vault" ? String(result.vaultPda) : arena.vaultAddress;
      const r = await fetch("/api/chain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: kind === "create-vault" ? "attach" : "sync",
          arenaId: arena.id,
          vaultAddress,
          signature: result.signature,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setChain(j);
      await refresh();
      notify("Transaction and protocol account verified on devnet");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel chain-arena">
      <div className="section-heading">
        <div>
          <div className="eyebrow accent">PREDICT · ACTUAL SOLANA DEVNET</div>
          <h2>Trade with test USDC</h2>
        </div>
        <Layers3 size={25} />
      </div>
      <p className="muted">
        This optional market uses test USDC on Solana devnet. It has no real
        money value and is separate from your group’s points competition.
      </p>
      {!user.wallet ? (
        <div className="notice">
          <Wallet size={17} />
          Connect and verify your Solana wallet in the top bar to use test-USDC
          markets.
        </div>
      ) : !arena.vaultAddress ? (
        <>
          {arena.creatorId === user.id ? (
            <button
              className="button secondary"
              disabled={busy || Date.parse(arena.commitDeadline) <= Date.now()}
              onClick={() => run("create-vault")}
            >
              Set up test-USDC market
            </button>
          ) : (
            <p className="muted">
              The arena creator needs to set up the test-USDC market first.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="data-row">
            <span>Commitment vault</span>
            <a
              className="text-link"
              href={`https://explorer.solana.com/address/${arena.vaultAddress}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
            >
              {arena.vaultAddress.slice(0, 7)}…{arena.vaultAddress.slice(-5)}{" "}
              <ExternalLink size={12} />
            </a>
          </div>
          {chain && (
            <>
              <div className="data-row">
                <span>On-chain commitments</span>
                <strong>
                  {(Number(chain.yesAtomic) / 1e6).toFixed(2)} YES /{" "}
                  {(Number(chain.noAtomic) / 1e6).toFixed(2)} NO mUSDC
                </strong>
              </div>
              <div className="data-row">
                <span>Predictions close</span>
                <strong>
                  {new Date(chain.commitEndTs * 1000).toLocaleString()}
                </strong>
              </div>
              {chain.market && (
                <div className="data-row">
                  <span>Actual market-implied YES price</span>
                  <strong>{(chain.market.price * 100).toFixed(2)}%</strong>
                </div>
              )}
            </>
          )}
          <div className="protocol-buttons">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => run("read")}
            >
              <RefreshCw size={13} />
              Read protocol state
            </button>
            {!arena.marketAddress ? (
              <>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("commit-yes")}
                >
                  Commit 1 mUSDC · YES
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("commit-no")}
                >
                  Commit 1 mUSDC · NO
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("launch")}
                >
                  Launch eligible market
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("refund")}
                >
                  Refund eligible commitment
                </button>
              </>
            ) : (
              <>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("buy-yes")}
                >
                  Buy YES · 1 mUSDC
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("buy-no")}
                >
                  Buy NO · 1 mUSDC
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("sell-yes")}
                >
                  Sell 1 YES token
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("sell-no")}
                >
                  Sell 1 NO token
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("claim-lp")}
                >
                  Claim protocol LP position
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => run("claim")}
                >
                  Claim eligible winnings
                </button>
                {arena.creatorId === user.id && arena.resolution && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      run(
                        arena.resolution!.side === "YES"
                          ? "resolve-yes"
                          : "resolve-no",
                      )
                    }
                  >
                    Resolve on-chain · {arena.resolution.side}
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
      {busy && (
        <p className="muted">
          Simulating the devnet transaction, then waiting for your explicit
          wallet approval…
        </p>
      )}
      {arena.transactions.map((t) => (
        <a
          key={t.signature}
          className="transaction-link"
          href={`https://explorer.solana.com/tx/${t.signature}?cluster=devnet`}
          target="_blank"
          rel="noreferrer"
        >
          {t.kind} · {t.signature.slice(0, 12)}… <ExternalLink size={12} />
        </a>
      ))}
      <p className="fine-print">
        Devnet mock USDC has no real value. Network fees and account rent
        require devnet SOL. Failed or unverified transactions never mark a
        market live.
      </p>
    </section>
  );
}
