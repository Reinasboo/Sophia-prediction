"use client";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  LockKeyhole,
  Users,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
type Preview = {
  title: string;
  group: string;
  memberCount: number;
  deadline: string;
  commitDeadline: string;
  isMember: boolean;
  closed: boolean;
  visibility: string;
};
export function InvitationLanding({
  code,
  userId,
  signUp,
  joined,
  home,
}: {
  code: string;
  userId?: string;
  signUp: () => void;
  joined: (id: string) => void;
  home: () => void;
}) {
  const [preview, setPreview] = useState<Preview>(),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [requested, setRequested] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setPreview(undefined);
    setError("");
    try {
      const r = await fetch(
        `/api/invitations?code=${encodeURIComponent(code)}`,
        { signal: AbortSignal.timeout(15000) },
      );
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setPreview(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [code]);
  useEffect(() => {
    load();
  }, [load]);
  const join = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join-invite", data: { code } }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      joined(data.result.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [code, joined]);
  useEffect(() => {
    if (userId && requested) {
      setRequested(false);
      join();
    }
  }, [userId, requested, join]);
  return (
    <section className="invitation-landing" aria-label="Market invitation">
      <div className="invitation-symbol">
        <LockKeyhole size={27} />
      </div>
      <span className="eyebrow">You’re invited</span>
      {loading ? (
        <>
          <h1>Opening your invitation…</h1>
          <LoaderCircle className="spin" size={20} />
        </>
      ) : preview ? (
        <>
          <h1>{preview.title}</h1>
          <p>
            {preview.isMember
              ? "You’re already a member of this market. Open it to continue."
              : `${preview.group} invited you to predict with them. Join the market to read the rules, make your own call, and see how your group does.`}
          </p>
          <div className="invitation-facts">
            <span>
              <Users size={15} />
              {preview.memberCount}{" "}
              {preview.memberCount === 1 ? "member" : "members"}
            </span>
            <span>
              {preview.visibility === "private"
                ? "Invite-only market"
                : "Public market"}
            </span>
            <span>USDC · Solana devnet</span>
          </div>
          {preview.closed && (
            <div className="notice">
              Predictions have closed. You can still join to follow the
              discussion and results.
            </div>
          )}
          <div className="invitation-steps">
            <span>
              <CheckCircle2 size={16} />
              Written reasoning stays hidden until the reveal
            </span>
            <span>
              <CheckCircle2 size={16} />
              Connect a wallet to predict with USDC
            </span>
          </div>
          <button
            className="button"
            disabled={busy}
            onClick={() => {
              if (!userId) {
                setRequested(true);
                signUp();
              } else join();
            }}
          >
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" />
                Joining…
              </>
            ) : preview.isMember ? (
              "Open market"
            ) : userId ? (
              "Join market"
            ) : (
              "Join and get started"
            )}
            {!busy && <ArrowRight size={16} />}
          </button>
        </>
      ) : (
        <>
          <h1>This invitation isn’t available.</h1>
          <p>
            The link may have expired or been replaced. Ask the person who
            invited you for a new link.
          </p>
        </>
      )}
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {!loading && !preview && (
        <button className="button secondary" onClick={load}>
          Try again
        </button>
      )}
      <button className="text-link" onClick={home}>
        Back to Sophia
      </button>
    </section>
  );
}
