"use client";
import { formatDateTime } from "@/lib/format";
import { useState } from "react";
import { Copy, Link2, RefreshCw, Check } from "lucide-react";
import type { Arena } from "@/lib/domain";
import { invitationUrl } from "@/lib/invitation-links";
export function ArenaInvitation({
  arena,
  busy,
  act,
  origin,
}: {
  arena: Arena;
  origin: string;
  busy: boolean;
  act: (
    action: string,
    data: Record<string, unknown>,
    success?: string,
  ) => Promise<unknown>;
}) {
  const [copied, setCopied] = useState(false),
    [copyError, setCopyError] = useState("");
  const rules = arena.invitation,
    expired =
      rules &&
      (Date.parse(rules.expires) <= Date.now() || rules.uses >= rules.maxUses);
  return (
    <section className="arena-invitation">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Market access</span>
          <h3>Your invitation link</h3>
        </div>
        <Link2 size={20} />
      </div>
      <p className="muted">
        Anyone with a valid link can join this room. Replacing the link keeps
        current members and invalidates the previous invitation.
      </p>
      {rules ? (
        <p className="fine-print">
          {expired
            ? "Expired or fully used"
            : `Expires ${formatDateTime(rules.expires)}`}{" "}
          · {rules.uses} of {rules.maxUses} uses
        </p>
      ) : (
        <p className="fine-print">
          This link currently has no expiry or use limit. Replace it below to
          set limits.
        </p>
      )}
      <button
        className="button secondary small"
        disabled={!!expired}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              invitationUrl(origin, arena.invite),
            );
            setCopied(true);
            setCopyError("");
          } catch {
            setCopyError(
              "Clipboard access is unavailable. Use your browser’s share controls.",
            );
          }
        }}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}{" "}
        {copied ? "Invitation copied" : "Copy invitation"}
      </button>
      {copyError && (
        <p role="status" className="fine-print">
          {copyError}
        </p>
      )}
      <form
        className="invitation-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await act(
              "invitation-rotate",
              {
                arenaId: arena.id,
                hours: Number(f.get("hours")),
                maxUses: Number(f.get("maxUses")),
              },
              "New invitation created. Previous link is no longer valid.",
            )
          )
            setCopied(false);
        }}
      >
        <div className="form-grid">
          <label className="field">
            Link expires in
            <select name="hours" defaultValue="168">
              <option value="24">24 hours</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
          </label>
          <label className="field">
            Maximum new members
            <input
              name="maxUses"
              type="number"
              min={1}
              max={1000}
              defaultValue={25}
              required
            />
          </label>
        </div>
        <button className="button secondary small" disabled={busy}>
          <RefreshCw size={14} />
          Replace invitation link
        </button>
      </form>
    </section>
  );
}
