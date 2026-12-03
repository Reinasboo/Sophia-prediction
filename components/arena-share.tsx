"use client";
import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import type { Arena } from "@/lib/domain";
import { invitationUrl } from "@/lib/invitation-links";
export function ArenaShare({
  arena,
  origin,
}: {
  arena: Arena;
  origin: string;
}) {
  const [copied, setCopied] = useState(false),
    [error, setError] = useState("");
  const url = invitationUrl(origin, arena.invite);
  return (
    <div className="arena-share">
      <Link2 size={28} />
      <span className="eyebrow accent">INVITE YOUR GROUP</span>
      <h2>Good questions are better together.</h2>
      <p>
        Send this link to the people you want in this arena. They can join with
        a display name—no wallet needed.
      </p>
      <label className="field">
        Invitation link
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <button
        className="button full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setError("");
          } catch {
            setError("Select the link above and copy it to share.");
          }
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
        {copied ? "Link copied" : "Copy invite link"}
      </button>
      {error && (
        <p className="fine-print" role="status">
          {error}
        </p>
      )}
      <p className="fine-print">
        Anyone with a valid link can join. You can replace or limit it in the
        arena’s Rules tab.
      </p>
    </div>
  );
}
