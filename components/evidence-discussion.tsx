"use client";
import { formatDateTime } from "@/lib/format";
import { useState } from "react";
import { MessageSquare, ExternalLink, Flag } from "lucide-react";
import type { Evidence, Profile } from "@/lib/domain";
const kinds = {
  question: "Question",
  counter: "Counter-evidence",
  assumption: "Assumption",
  outdated: "Outdated-source flag",
};
export function EvidenceDiscussion({
  evidence,
  arenaId,
  profiles,
  canPost,
  busy,
  act,
}: {
  evidence: Evidence;
  arenaId: string;
  profiles: Profile[];
  canPost: boolean;
  busy: boolean;
  act: (
    action: string,
    data: Record<string, unknown>,
    success?: string,
  ) => Promise<unknown>;
}) {
  const [expanded, setExpanded] = useState(false);
  const entries = evidence.discussion || [];
  return (
    <div className="evidence-discussion">
      {entries.some((e) => e.kind === "outdated") && (
        <p className="evidence-source-flag">
          <Flag size={13} />A member flagged this source as potentially
          outdated. Review the discussion before relying on it.
        </p>
      )}
      <button
        className="text-link"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <MessageSquare size={14} />
        Discuss this evidence · {entries.length}
      </button>
      {expanded && (
        <div className="evidence-thread">
          {entries.map((entry) => (
            <article key={entry.id}>
              <div>
                <strong>
                  {profiles.find((p) => p.id === entry.userId)?.name ||
                    "Member"}
                </strong>
                <span>{kinds[entry.kind]}</span>
              </div>
              <p>{entry.body}</p>
              {entry.url && (
                <a
                  className="text-link"
                  href={entry.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Supporting source
                  <ExternalLink size={12} />
                </a>
              )}
              <time dateTime={entry.created}>
                {formatDateTime(entry.created)}
              </time>
            </article>
          ))}
          {canPost ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                if (
                  await act(
                    "evidence-discuss",
                    {
                      arenaId,
                      id: evidence.id,
                      kind: f.get("kind"),
                      body: f.get("body"),
                      url: f.get("url"),
                    },
                    "Contribution recorded",
                  )
                )
                  form.reset();
              }}
            >
              <label className="field">
                Contribution type
                <select name="kind">
                  {Object.entries(kinds).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Your contribution
                <textarea
                  name="body"
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  required
                  placeholder="Ask a precise question, explain an assumption, or share what changed."
                />
              </label>
              <label className="field">
                Supporting source (optional)
                <input
                  name="url"
                  type="url"
                  maxLength={2000}
                  placeholder="https://"
                />
              </label>
              <button className="button secondary small" disabled={busy}>
                Add to discussion
              </button>
            </form>
          ) : (
            <p className="fine-print">
              Join this market to contribute to its evidence discussion.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
