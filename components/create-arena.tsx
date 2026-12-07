"use client";
import { formatDateTime } from "@/lib/format";
import { useEffect, useMemo, useState, useRef } from "react";
import type { Arena } from "@/lib/domain";
import { findSimilarMarkets } from "@/lib/market-similarity";
import { predictScheduleError } from "@/lib/pool-lifecycle";
import {
  MARKET_DIMENSIONS,
  DIMENSION_COPY,
  networkMembers,
  type MarketDimension,
} from "@/lib/market-network";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LockKeyhole,
  Globe2,
  FileCheck2,
  LoaderCircle,
} from "lucide-react";

type Draft = {
  forecastVisibility: string;
  observationStart: string;
  marketDimension: string;
  correlationStart: string;
  correlationOperator: string;
  firstMarket: string;
  firstSide: string;
  secondMarket: string;
  secondSide: string;
  title: string;
  description: string;
  category: string;
  group: string;
  visibility: string;
  deadline: string;
  commitDeadline: string;
  minimum: string;
  asset: string;
  window: string;
  yesCondition: string;
  noCondition: string;
  resolutionSource: string;
};
const localDate = (hours: number) => {
  const d = new Date(Date.now() + hours * 3600000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
/**
 * Starting points for common markets. Each fills the rules, source and a fundable schedule
 * (predictions close within PREDICT's 7-day limit); every field stays editable.
 */
const TEMPLATES: {
  name: string;
  values: Partial<Draft>;
  /** Hours from now until predictions close, and until the event deadline. */
  hours: [number, number];
}[] = [
  {
    name: "Rate decision",
    values: {
      category: "Economics",
      title: "Will the Fed cut rates at its next meeting?",
      yesCondition:
        "The official policy statement lowers the target rate by any amount.",
      noCondition: "The statement leaves the rate unchanged or raises it.",
      resolutionSource: "The central bank's official policy statement",
    },
    hours: [24, 30],
  },
  {
    name: "Match result",
    values: {
      category: "Sports",
      title: "Will the home team win on Saturday?",
      yesCondition:
        "The home team wins in regulation time, per the official result.",
      noCondition:
        "The match ends in a draw or an away win, or is not played by the deadline.",
      resolutionSource: "The league's official match result",
    },
    hours: [48, 54],
  },
  {
    name: "Price level",
    values: {
      category: "Crypto",
      title: "Will SOL trade above $70 at 00:00 UTC on Friday?",
      yesCondition:
        "The named exchange's one-minute candle at the stated time opens above the threshold.",
      noCondition: "That candle opens at or below the threshold.",
      resolutionSource: "The named exchange's one-minute candles",
    },
    hours: [36, 72],
  },
  {
    name: "Release date",
    values: {
      category: "Technology",
      title: "Will the product ship publicly before the deadline?",
      yesCondition:
        "The product is generally available to the public before the deadline.",
      noCondition:
        "It is not publicly available by then. Betas and waitlists do not count.",
      resolutionSource: "The company's official release notes or announcement",
    },
    hours: [72, 144],
  },
  {
    name: "Friends' bet",
    values: {
      category: "Other",
      visibility: "private",
      title: "Will it happen before the weekend?",
      yesCondition: "It happens before the deadline, as agreed by the group.",
      noCondition: "It does not happen before the deadline.",
      resolutionSource:
        "Agreed by the group. The creator posts the evidence when resolving.",
    },
    hours: [20, 24],
  },
];

const blankDraft = (): Draft => ({
  forecastVisibility: "open",
  observationStart: localDate(0),
  marketDimension: "event",
  correlationStart: localDate(0),
  correlationOperator: "ALL",
  firstMarket: "",
  firstSide: "YES",
  secondMarket: "",
  secondSide: "YES",
  title: "",
  description: "",
  category: "Other",
  group: "",
  visibility: "public",
  deadline: localDate(24),
  commitDeadline: localDate(2),
  minimum: "2",
  asset: "BTC",
  window: "900",
  yesCondition: "",
  noCondition: "",
  resolutionSource: "",
});
const categories = [
  "Crypto",
  "Sports",
  "Economics",
  "Technology",
  "Gaming",
  "Culture",
  "Politics",
  "Other",
];

export function CreateArena({
  busy,
  userId,
  onSubmit,
  parent,
  dimension,
  arenas = [],
}: {
  busy: boolean;
  userId: string;
  parent?: Arena;
  dimension?: MarketDimension;
  arenas?: Arena[];
  onSubmit: (values: Record<string, unknown>) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [ready, setReady] = useState(false),
    [saved, setSaved] = useState(false),
    [review, setReview] = useState(false),
    [error, setError] = useState("");
  const key = `sophia-arena-draft:${userId}${parent ? `:consequence:${parent.id}:${dimension || "consequence"}` : ""}`;
  const linkedMarkets = parent
    ? networkMembers(parent, arenas).filter(
        (a) =>
          !a.sample &&
          a.currency === "USDC" &&
          a.marketDimension !== "correlation" &&
          a.members.includes(userId),
      )
    : [];
  const similarMarkets = useMemo(
    () =>
      findSimilarMarkets(
        draft.title,
        arenas.filter(
          (arena) =>
            !arena.sample &&
            arena.currency === "USDC" &&
            (arena.visibility === "public" || arena.members.includes(userId)),
        ),
      ),
    [arenas, draft.title, userId],
  );
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (review) heading.current?.focus();
  }, [review]);
  useEffect(() => {
    setDraft({
      ...blankDraft(),
      marketDimension: dimension || (parent ? "consequence" : "event"),
      ...(parent
        ? {
            correlationStart: new Date(
              Date.parse(parent.observationStart || parent.created) -
                new Date().getTimezoneOffset() * 60000,
            )
              .toISOString()
              .slice(0, 16),
          }
        : {}),
      ...(parent
        ? {
            group: parent.group,
            category: parent.category,
            visibility: parent.visibility,
          }
        : {}),
    });
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored),
          defaults = blankDraft();
        for (const field of Object.keys(defaults) as (keyof Draft)[])
          if (typeof parsed[field] === "string")
            defaults[field] = parsed[field];
        setDraft(defaults);
        setSaved(true);
      }
    } catch {}
    setReady(true);
  }, [key]);
  const update = (name: keyof Draft, value: string) => {
    const next = { ...draft, [name]: value };
    setDraft(next);
    setError("");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };
  const field = (
    name: keyof Draft,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="field">
      {label}
      <input
        name={name}
        value={draft[name]}
        onChange={(e) => update(name, e.target.value)}
        required
        {...props}
      />
    </label>
  );
  const area = (
    name: keyof Draft,
    label: string,
    placeholder: string,
    maxLength = 2000,
  ) => (
    <label className="field">
      {label}
      <textarea
        name={name}
        value={draft[name]}
        onChange={(e) => update(name, e.target.value)}
        placeholder={placeholder}
        minLength={10}
        maxLength={maxLength}
        required
        rows={3}
      />
    </label>
  );
  const validate = () => {
    if (
      !Number.isFinite(Date.parse(draft.commitDeadline)) ||
      !Number.isFinite(Date.parse(draft.deadline))
    )
      return "Choose valid prediction closing and event deadline times.";
    const schedule = predictScheduleError(
      new Date(draft.commitDeadline).toISOString(),
      new Date(draft.deadline).toISOString(),
    );
    if (schedule) return schedule;
    if (
      !Number.isFinite(Date.parse(draft.observationStart)) ||
      Date.parse(draft.observationStart) >= Date.parse(draft.deadline)
    )
      return "Start the observation window before the event deadline.";
    if (
      draft.yesCondition.trim().toLowerCase() ===
      draft.noCondition.trim().toLowerCase()
    )
      return "YES and NO need different, mutually exclusive outcome conditions.";
    if (
      draft.marketDimension === "correlation" &&
      (!parent ||
        !draft.firstMarket ||
        !draft.secondMarket ||
        draft.firstMarket === draft.secondMarket)
    )
      return "Choose two different markets in this event network for your combination.";
    if (
      draft.marketDimension === "correlation" &&
      (!Number.isFinite(Date.parse(draft.correlationStart)) ||
        Date.parse(draft.correlationStart) >= Date.parse(draft.deadline))
    )
      return "Choose a valid start and end for the combination window.";
    return "";
  };
  if (!ready) return <p className="muted">Preparing your market…</p>;
  return (
    <div className="arena-composer">
      {parent && (
        <div className="composer-privacy">
          <div>
            <strong>Consequence of: {parent.title}</strong>
            <p>
              This is a separate prediction with its own rules, deadline,
              original forecasts, and score. It does not inherit the original
              event’s result.
            </p>
          </div>
        </div>
      )}
      <h2 ref={heading} tabIndex={-1}>
        {review ? "Review your market" : "Create a market"}
      </h2>
      <p>
        {review
          ? "Check the question, rules, and deadlines before inviting your group."
          : "Ask a question with a clear YES or NO answer. Add the rules your group will use to check the result."}
      </p>
      <div className="composer-progress" aria-label="Creation progress">
        <span className={!review ? "current" : ""}>01 Define the market</span>
        <ArrowRight size={14} />
        <span className={review ? "current" : ""}>02 Review & publish</span>
      </div>
      <div className="draft-status">
        <FileCheck2 size={14} />
        {saved
          ? "Draft saved on this device"
          : "Your draft stays in this browser"}
        <span>
          Private questions may contain sensitive information. Use a trusted
          device.
        </span>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {!review ? (
        <form
          className="create-form"
          onSubmit={(e) => {
            e.preventDefault();
            const issue = validate();
            setError(issue);
            if (!issue) setReview(true);
          }}
        >
          <fieldset className="composer-section">
            <legend>
              <span>01</span>The question
            </legend>
            <p>
              A clear binary question makes the final result easier to verify.
            </p>
            {!parent && (
              <div
                className="composer-templates"
                role="group"
                aria-label="Start from a template"
              >
                <span>Start from</span>
                {TEMPLATES.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => {
                      const next = {
                        ...draft,
                        ...t.values,
                        commitDeadline: localDate(t.hours[0]),
                        deadline: localDate(t.hours[1]),
                      };
                      setDraft(next);
                      setError("");
                      try {
                        localStorage.setItem(key, JSON.stringify(next));
                        setSaved(true);
                      } catch {}
                    }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {field("title", "The question", {
              minLength: 12,
              maxLength: 160,
              placeholder: "Will a specific outcome happen by a specific date?",
            })}
            {similarMarkets.length > 0 && (
              <aside
                className="composer-similar"
                aria-label="Similar questions to review"
                role="status"
              >
                <strong>Similar questions to review</strong>
                <p>
                  These may cover the same event. Compare the rules and dates;
                  similar wording alone does not make a duplicate.
                </p>
                <ul>
                  {similarMarkets.map((match) => (
                    <li key={match.id}>
                      <span>{match.title}</span>
                      <small>{match.reason}</small>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            <label className="field">
              Market dimension
              <select
                aria-label="Market dimension"
                value={draft.marketDimension}
                onChange={(e) => update("marketDimension", e.target.value)}
              >
                {MARKET_DIMENSIONS.filter(
                  (d) => parent || d !== "correlation",
                ).map((d) => (
                  <option value={d} key={d}>
                    {DIMENSION_COPY[d].title}
                  </option>
                ))}
              </select>
              <small>
                {
                  DIMENSION_COPY[draft.marketDimension as MarketDimension]
                    ?.description
                }
              </small>
            </label>
            {draft.marketDimension === "correlation" && (
              <div className="composer-correlation">
                <h3>Connect two outcomes</h3>
                <label className="field">
                  Combination payoff rule
                  <select
                    value={draft.correlationOperator}
                    onChange={(e) =>
                      update("correlationOperator", e.target.value)
                    }
                  >
                    <option value="ALL">
                      AND · both required outcomes must happen
                    </option>
                    <option value="ANY">
                      OR · at least one required outcome must happen
                    </option>
                  </select>
                </label>
                <p>
                  {draft.correlationOperator === "ANY"
                    ? "YES requires at least one specified outcome."
                    : "YES requires both specified outcomes."}{" "}
                  Their event deadlines must fall inside this combination’s
                  window. Existing market rules determine how each outcome is
                  measured.
                </p>
                {field("correlationStart", "Combination window starts", {
                  type: "datetime-local",
                })}
                {(["first", "second"] as const).map((order, i) => (
                  <div className="form-grid" key={order}>
                    <label className="field">
                      {i ? "Second condition market" : "First condition market"}
                      <select
                        required
                        value={draft[`${order}Market`]}
                        onChange={(e) =>
                          update(`${order}Market`, e.target.value)
                        }
                      >
                        <option value="">Choose a connected market</option>
                        {linkedMarkets.map((a) => (
                          <option value={a.id} key={a.id}>
                            {a.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      Required outcome
                      <select
                        value={draft[`${order}Side`]}
                        onChange={(e) => update(`${order}Side`, e.target.value)}
                      >
                        <option value="YES">YES</option>
                        <option value="NO">NO</option>
                      </select>
                    </label>
                  </div>
                ))}
                <p className="fine-print">
                  The event deadline below is this combination’s window end.
                  Close predictions before either linked event deadline.
                  Unsupported, disputed or voided source outcomes leave the
                  combination unresolved.
                </p>
              </div>
            )}
            {area(
              "description",
              "Context",
              "What does your circle need to understand about this question?",
              3000,
            )}
            <div className="form-grid">
              {field("group", "Group name", {
                minLength: 2,
                maxLength: 60,
                placeholder: "Your group or community name",
              })}
              <label className="field">
                Category
                <select
                  name="category"
                  value={draft.category}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>
          <fieldset className="composer-section">
            <legend>
              <span>02</span>The agreement
            </legend>
            <p>
              Use mutually exclusive outcomes and a source your circle can check
              independently.
            </p>
            {area(
              "yesCondition",
              "YES means",
              "The exact condition that must be met for YES.",
            )}
            {area(
              "noCondition",
              "NO means",
              "What resolves NO, including what happens if the threshold is not met.",
            )}
            {field("resolutionSource", "Resolution source", {
              minLength: 5,
              maxLength: 2000,
              placeholder:
                "Official publication, result page, or verifiable observation",
            })}
          </fieldset>
          <fieldset className="composer-section">
            <legend>
              <span>03</span>Timing & participation
            </legend>
            <p>
              Deadlines use your device’s local time (
              {Intl.DateTimeFormat().resolvedOptions().timeZone}).
            </p>
            <div className="form-grid">
              {field("commitDeadline", "Predictions close", {
                type: "datetime-local",
              })}
              {field("deadline", "Event deadline", { type: "datetime-local" })}
              {field("observationStart", "Observation window starts", {
                type: "datetime-local",
              })}
            </div>
            <div className="form-grid">
              {field("minimum", "Minimum forecasters", {
                type: "number",
                min: 2,
                max: 100,
              })}
              <label className="field">
                Market visibility
                <select
                  name="visibility"
                  value={draft.visibility}
                  onChange={(e) => update("visibility", e.target.value)}
                >
                  <option value="private">Private · invite only</option>
                  <option value="public">
                    Public · visible in Discover immediately
                  </option>
                </select>
              </label>
              <label className="field">
                Original forecasts
                <select
                  name="forecastVisibility"
                  value={draft.forecastVisibility}
                  onChange={(e) => update("forecastVisibility", e.target.value)}
                >
                  <option value="open">Open · visible when submitted</option>
                  <option value="sealed">
                    Sealed · hidden until group reveal
                  </option>
                </select>
                <small>
                  Trading and on-chain transactions stay public in either mode.
                </small>
              </label>
            </div>
            <div className="composer-privacy">
              {draft.visibility === "private" ? (
                <LockKeyhole size={20} />
              ) : (
                <Globe2 size={20} />
              )}
              <div>
                <strong>
                  {draft.visibility === "private"
                    ? "Only invited members can see this market"
                    : "Anyone can discover this question"}
                </strong>
                <p>
                  {draft.visibility === "private"
                    ? "You’ll receive an invitation link after creating the market."
                    : "Anyone can find and open this market in Discover as soon as you publish it. USDC trading opens after the pool is funded and its on-chain launch is verified."}
                </p>
              </div>
            </div>
          </fieldset>
          <fieldset className="composer-section">
            <legend>
              <span>04</span>After the outcome
            </legend>
            <p>
              Optionally open a separate Sophia round after resolution to
              forecast the related asset’s next move.
            </p>
            <div className="form-grid">
              <label className="field">
                Related asset
                <select
                  name="asset"
                  value={draft.asset}
                  onChange={(e) => update("asset", e.target.value)}
                >
                  {["BTC", "ETH", "SOL"].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Sophia window
                <select
                  name="window"
                  value={draft.window}
                  onChange={(e) => update("window", e.target.value)}
                >
                  <option value="900">15 minutes</option>
                  <option value="1800">30 minutes</option>
                  <option value="3600">1 hour</option>
                </select>
              </label>
            </div>
          </fieldset>
          <button className="button full" type="submit">
            Review market
            <ArrowRight size={17} />
          </button>
        </form>
      ) : (
        <div className="composer-review">
          <div className="review-question">
            <span className="eyebrow">
              {draft.category},{" "}
              {draft.visibility === "private" ? "invite only" : "public"}
            </span>
            <h3>{draft.title}</h3>
            <p>{draft.description}</p>
            <span>{draft.group}</span>
          </div>
          <dl>
            {[
              ["YES", draft.yesCondition],
              ["NO", draft.noCondition],
              ["Source", draft.resolutionSource],
              [
                "Predictions close",
                formatDateTime(draft.commitDeadline),
              ],
              ["Event deadline", formatDateTime(draft.deadline)],
              ["Minimum forecasters", draft.minimum],
              [
                "Sophia round",
                `${draft.asset} · ${Number(draft.window) / 60} minutes · opened separately after resolution`,
              ],
              ["Participation", "USDC · Solana devnet"],
              [
                "Original forecasts",
                draft.forecastVisibility === "sealed"
                  ? "Sealed until group reveal"
                  : "Visible when submitted",
              ],
              [
                "Market dimension",
                DIMENSION_COPY[draft.marketDimension as MarketDimension]
                  ?.title || "Event markets",
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="composer-privacy">
            <Check size={20} />
            <p>
              Your original predictions remain on record. Outcomes need
              supporting evidence and a confirmed on-chain result. Test USDC has
              no real value.
            </p>
          </div>
          <div className="composer-review-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setReview(false)}
            >
              <ArrowLeft size={16} />
              Edit details
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                const issue = validate();
                if (issue) {
                  setError(issue);
                  setReview(false);
                  return;
                }
                const ok = await onSubmit({
                  ...draft,
                  ...(draft.marketDimension === "correlation"
                    ? {
                        correlation: {
                          operator: draft.correlationOperator,
                          windowStart: new Date(
                            draft.correlationStart,
                          ).toISOString(),
                          windowEnd: new Date(draft.deadline).toISOString(),
                          legs: [
                            {
                              arenaId: draft.firstMarket,
                              side: draft.firstSide,
                            },
                            {
                              arenaId: draft.secondMarket,
                              side: draft.secondSide,
                            },
                          ],
                        },
                      }
                    : {}),
                  ...(parent ? { parentArenaId: parent.id } : {}),
                  source:
                    draft.visibility === "private" ? "private" : "original",
                  deadline: new Date(draft.deadline).toISOString(),
                  observationStart: new Date(
                    draft.observationStart,
                  ).toISOString(),
                  commitDeadline: new Date(draft.commitDeadline).toISOString(),
                  minimum: Number(draft.minimum),
                  window: Number(draft.window),
                });
                if (ok)
                  try {
                    localStorage.removeItem(key);
                  } catch {}
              }}
            >
              {busy ? (
                <>
                  <LoaderCircle size={16} className="spin" />
                  Creating market…
                </>
              ) : draft.visibility === "public" ? (
                "Publish public market"
              ) : (
                "Create and get invite link"
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
