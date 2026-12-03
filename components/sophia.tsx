"use client";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Compass,
  Layers3,
  Trophy,
  Activity,
  Users,
  GitBranch,
  Orbit as OrbitIcon,
  Plus,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Wallet,
  ArrowUpRight,
  Clock,
  Lock,
  Globe,
  Flame,
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  MessageSquare,
  SlidersHorizontal,
  Bookmark,
  ThumbsUp,
  Flag,
  TrendingUp,
  TrendingDown,
  Link as LinkIcon,
  LogOut,
  Settings,
  CalendarDays,
  Swords,
  CheckCircle2,
  Info,
  LoaderCircle,
  Sparkles,
  Target,
  Radio,
  FileText,
} from "lucide-react";
import type { State, Arena, Profile, Prediction, Side } from "@/lib/domain";
import { stats, brier } from "@/lib/domain";
import { ChainArena } from "./chain-arena";
import { BattleScore } from "./battle-score";
import { Leagues } from "./leagues";
import { AccountLinks } from "./account-links";
import { OracleChallenges } from "./oracle-challenges";
import { CommunityIntelligence } from "./community-intelligence";
import { GroupConnections } from "./group-connections";
import { ArenaAnnouncements } from "./arena-announcements";
import { DeveloperKeys } from "./developer-keys";
import { ResearchAgent } from "./research-agent";
import { SourceRadar } from "./source-radar";
import { DiscoverFeature } from "./discover-feature";
import { WorkspaceStart } from "./workspace-start";
import { CreateArena } from "./create-arena";
import { MarketHistory } from "./market-history";
import { EvidenceDiscussion } from "./evidence-discussion";
import { ConsequenceChain } from "./consequence-chain";
import { ArenaInvitation } from "./arena-invitation";
import { BrandLogo } from "./brand-logo";
import { Mark, ArenaArt } from "./art";
type AppState = State & { me: Profile | null };
type Modal =
  | "onboard"
  | "create"
  | "import"
  | "group"
  | "battle"
  | "wallet"
  | "settings"
  | null;
const categories = [
  "All arenas",
  "Crypto",
  "Sports",
  "Economics",
  "Technology",
  "Gaming",
  "Culture",
  "Politics",
];
const stageLabels: Record<string, string> = {
  COMMITMENT_OPEN: "Sealing predictions",
  LIVE: "Crowd challenge",
  EVENT_PENDING_RESOLUTION: "Awaiting resolution",
  SOPHIA_OPEN: "Sophia round",
  COMPLETED: "Completed",
  DISPUTED: "Under dispute",
  VOIDED: "Voided",
};
const nav = [
  { label: "Discover", path: "/", icon: Compass },
  { label: "My arenas", path: "/my-arenas", icon: Layers3 },
  { label: "Path explorer", path: "/paths", icon: GitBranch },
  { label: "Sophia rounds", path: "/sophia", icon: OrbitIcon },
  { label: "Leaderboard", path: "/leaderboard", icon: Trophy },
  { label: "Activity", path: "/activity", icon: Activity },
];
const time = (date: string) => {
  const ms = Date.parse(date) - Date.now();
  if (ms <= 0) return "Closed";
  const h = Math.floor(ms / 3600000);
  return h >= 24
    ? `${Math.floor(h / 24)}d ${h % 24}h`
    : h
      ? `${h}h ${Math.floor(ms / 60000) % 60}m`
      : `${Math.max(1, Math.floor(ms / 60000))}m`;
};
const ago = (date: string) => {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  return m < 1
    ? "Just now"
    : m < 60
      ? `${m}m ago`
      : m < 1440
        ? `${Math.floor(m / 60)}h ago`
        : `${Math.floor(m / 1440)}d ago`;
};
const pct = (v: number | null) =>
  v === null ? "—" : `${Math.round(v * 100)}%`;
const initials = (s: string) =>
  s
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
async function request(path: string, body?: unknown, method?: string) {
  const r = await fetch(path, {
    method: method || (body ? "POST" : "GET"),
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const result = await r.json().catch(() => ({
    error: "The service couldn’t respond. Please try again.",
  }));
  if (!r.ok) throw Error(result.error || "Something went wrong");
  return result;
}
function Avatar({
  name,
  size = 30,
  index = 0,
}: {
  name: string;
  size?: number;
  index?: number;
}) {
  return (
    <span
      className={`avatar avatar-${index % 5}`}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {initials(name)}
    </span>
  );
}
function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <OrbitIcon size={36} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function Conviction({ a, compact = false }: { a: Arena; compact?: boolean }) {
  const share = a.snapshot?.share;
  return (
    <div className={`conviction ${compact ? "compact" : ""}`}>
      <div className="conviction-labels">
        <span>
          Group conviction{" "}
          <strong>
            {share === undefined ? "Sealed" : `${Math.round(share)}%`}{" "}
            {share === undefined ? <Lock size={11} /> : <small>YES</small>}
          </strong>
        </span>
        <span>
          Crowd reference{" "}
          <strong>
            {a.crowd === undefined ? "—" : `${Math.round(a.crowd)}%`}{" "}
            {a.crowd !== undefined && <small>YES</small>}
          </strong>
        </span>
      </div>
      <div className="comparison-track">
        <i style={{ width: `${share || 0}%` }} />
        {a.crowd !== undefined && <b style={{ left: `${a.crowd}%` }} />}
      </div>
      {!compact && (
        <div className="comparison-legend">
          <span>
            <i /> Original group snapshot
          </span>
          <span>
            <b />{" "}
            {a.sample ? "Illustrative crowd reference" : "Market-implied price"}
          </span>
        </div>
      )}
    </div>
  );
}
export default function Sophia() {
  const [data, setData] = useState<AppState | null>(null),
    [path, setPath] = useState("/"),
    [modal, setModal] = useState<Modal>(null),
    [category, setCategory] = useState("All arenas"),
    [search, setSearch] = useState(""),
    [importUrl, setImportUrl] = useState(""),
    [filter, setFilter] = useState("All arenas"),
    [tab, setTab] = useState("Conviction"),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rank, setRank] = useState("Overall"),
    [myFilter, setMyFilter] = useState("All"),
    [walletName, setWalletName] = useState(""),
    [wallets, setWallets] = useState<
      { name: string; icon: string; connect: () => Promise<void> }[]
    >([]);
  const [services, setServices] = useState<Record<string, boolean>>({});
  const [storage, setStorage] = useState("sqlite");
  const [examples, setExamples] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [consequenceParent, setConsequenceParent] = useState<Arena>();
  const loadVersion = useRef(0);
  const onboardingDestination = useRef<Modal>(null);
  const [connection, setConnection] = useState<
    "connecting" | "live" | "reconnecting"
  >("connecting");
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const [state, health] = await Promise.all([
        request(`/api/state${examples ? "?examples=1" : ""}`),
        request("/api/health").catch(() => null),
      ]);
      if (version !== loadVersion.current) return;
      setData(state);
      setLoadError("");
      if (health) {
        setServices(health.services);
        setStorage(health.storage);
      }
    } catch (e) {
      if (version === loadVersion.current)
        setLoadError(
          "We couldn’t refresh your workspace. Your last loaded information is still here.",
        );
    }
  }, [examples]);
  useEffect(() => {
    try {
      setExamples(sessionStorage.getItem("sophia-examples") === "1");
    } catch {}
  }, []);
  const switchExamples = (enabled: boolean) => {
    setExamples(enabled);
    try {
      sessionStorage.setItem("sophia-examples", enabled ? "1" : "0");
    } catch {}
  };
  useEffect(() => {
    setPath(location.pathname);
    load();
    const pop = () => {
      setPath(location.pathname);
      setTab("Conviction");
    };
    addEventListener("popstate", pop);
    const platformReady = () => load();
    const platformError = () =>
      setError(
        "Platform authentication could not complete. Check the deployment’s platform credentials.",
      );
    addEventListener("sophia-platform-ready", platformReady);
    addEventListener("sophia-platform-error", platformError);
    const events = new EventSource("/api/events");
    events.onopen = () => setConnection("live");
    events.onerror = () => setConnection("reconnecting");
    events.onmessage = () => {
      if (!document.hidden) load();
    };
    const visible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      removeEventListener("popstate", pop);
      removeEventListener("sophia-platform-ready", platformReady);
      removeEventListener("sophia-platform-error", platformError);
      events.close();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!mobile || modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const drawer = document.getElementById("primary-navigation");
    const shell = document.querySelector<HTMLElement>(".main-shell");
    if (shell) shell.inert = true;
    const controls = () =>
      Array.from(
        drawer?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),a[href]",
        ) || [],
      ).filter((el) => el.getClientRects().length);
    controls()[0]?.focus();
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobile(false);
      }
      if (e.key === "Tab") {
        const elements = controls(),
          first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    const media = window.matchMedia("(max-width:760px)");
    const resized = () => {
      if (!media.matches) setMobile(false);
    };
    document.addEventListener("keydown", keys);
    media.addEventListener("change", resized);
    return () => {
      if (shell) shell.inert = false;
      document.removeEventListener("keydown", keys);
      media.removeEventListener("change", resized);
      previous?.focus();
    };
  }, [mobile, modal]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".modal");
    const shell = document.querySelector<HTMLElement>(".main-shell");
    const sidebar = document.querySelector<HTMLElement>(".sidebar");
    if (shell) shell.inert = true;
    if (sidebar) sidebar.inert = true;
    const focusables = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,textarea,select,a[href]",
        ) || [],
      );
    focusables()
      .find((el) => el.matches("input"))
      ?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setModal(null);
        return;
      }
      if (e.key === "Tab") {
        const els = focusables();
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      if (shell) shell.inert = false;
      if (sidebar) sidebar.inert = false;
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [modal, busy]);
  const go = (p: string) => {
    history.pushState({}, "", p);
    setPath(p);
    setMobile(false);
    setTab("Conviction");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const me = data?.me;
  const arena = path.startsWith("/arena/")
    ? data?.arenas.find((a) => a.id === path.split("/")[2])
    : undefined;
  const perform = async (
    action: string,
    payload: Record<string, unknown>,
    success?: string,
  ) => {
    if (!me) {
      setModal("onboard");
      return null;
    }
    setBusy(true);
    setError("");
    try {
      const { result } = await request("/api/actions", {
        action,
        data: payload,
      });
      await load();
      if (success) setToast(success);
      return result;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const open = (m: Modal) => {
    if (m === "create") setConsequenceParent(undefined);
    setMobile(false);
    setError("");
    if (!me && m !== "onboard" && m !== "wallet") {
      onboardingDestination.current = m;
      setModal("onboard");
    } else setModal(m);
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToast("Link copied to clipboard");
    } catch {
      setToast("Clipboard unavailable. Copy the link from your browser.");
    }
  };
  const invite = async (a: Arena) => {
    if (!a.invite) {
      setToast("Join this room to get its invitation link");
      return;
    }
    await copy(`${location.origin}/?invite=${a.invite}`);
  };
  useEffect(() => {
    if (!me) return;
    const launch = new URLSearchParams(location.search);
    if (launch.has("create") || launch.has("import")) {
      setModal(launch.has("create") ? "create" : "import");
      history.replaceState({}, "", location.pathname);
      return;
    }
    const code = new URLSearchParams(location.search).get("invite");
    if (code) {
      request("/api/actions", { action: "join-invite", data: { code } })
        .then(({ result }) => {
          history.replaceState({}, "", `/arena/${result.id}`);
          setPath(`/arena/${result.id}`);
          load();
        })
        .catch((e) => setError(e.message));
    }
  }, [me?.id, load]);
  const connectWallet = async () => {
    try {
      const { discoverWallets } = await import("@/lib/wallet");
      const found = discoverWallets();
      setWallets(
        found.map((w) => ({
          name: w.name,
          icon: w.icon,
          connect: async () => {
            setBusy(true);
            try {
              const name = await w.connect();
              setWalletName(name);
              await load();
              setModal(null);
              setToast("Wallet ownership verified on Solana devnet");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          },
        })),
      );
      setModal("wallet");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const filtered = (data?.arenas || []).filter(
    (a) =>
      (category === "All arenas" || a.category === category) &&
      (!search ||
        `${a.title} ${a.group} ${a.category}`
          .toLowerCase()
          .includes(search.toLowerCase())) &&
      (filter === "All arenas" ||
        (filter === "Closing soon" &&
          Date.parse(a.deadline) > Date.now() &&
          Date.parse(a.deadline) - Date.now() < 48 * 3600000) ||
        (filter === "Group forming" && a.stage === "COMMITMENT_OPEN") ||
        (filter === "Recently resolved" && !!a.resolution) ||
        (filter === "Sophia rounds" && a.stage === "SOPHIA_OPEN")),
  );
  const myArenas =
    myFilter === "Saved templates"
      ? data?.templates.map((t) => t.arena) || []
      : (data?.arenas || []).filter(
          (a) =>
            a.members.includes(me?.id || "") &&
            (myFilter === "All" ||
              myFilter === "Joined" ||
              (myFilter === "Created" && a.creatorId === me?.id) ||
              (myFilter === "Completed" && a.stage === "COMPLETED") ||
              (myFilter === "Sophia available" && a.stage === "SOPHIA_OPEN") ||
              (myFilter === "Awaiting resolution" &&
                !a.resolution &&
                Date.parse(a.deadline) <= Date.now() &&
                a.stage !== "VOIDED")),
        );
  function card(a: Arena) {
    return (
      <article className="arena-card" key={a.id}>
        <div className="card-visual">
          <button
            className="card-art-button"
            onClick={() => go(`/arena/${a.id}`)}
            aria-label={`Open ${a.title}`}
          >
            <ArenaArt kind={a.image} />
          </button>
          <div className="art-topline">
            <Badge
              tone={
                a.stage === "SOPHIA_OPEN"
                  ? "violet"
                  : a.stage === "COMMITMENT_OPEN"
                    ? "orange"
                    : "green"
              }
            >
              {a.stage === "COMMITMENT_OPEN" ? (
                <Lock size={10} />
              ) : (
                <Radio size={10} />
              )}{" "}
              {stageLabels[a.stage]}
            </Badge>
            <button
              className={`card-bookmark ${data?.templates.some((t) => t.arena.id === a.id) ? "saved" : ""}`}
              aria-label={`${data?.templates.some((t) => t.arena.id === a.id) ? "Saved" : "Save"} arena: ${a.title}`}
              aria-pressed={!!data?.templates.some((t) => t.arena.id === a.id)}
              onClick={() =>
                perform(
                  data?.templates.some((t) => t.arena.id === a.id)
                    ? "template-remove"
                    : "template",
                  { arenaId: a.id },
                  data?.templates.some((t) => t.arena.id === a.id)
                    ? "Arena removed from your templates"
                    : "Arena saved to your templates",
                )
              }
            >
              <Bookmark size={15} />
            </button>
          </div>
        </div>
        <div className="card-body">
          <div className="eyebrow card-category">
            {a.category}
            <span>
              {a.source === "polymarket"
                ? "POLYMARKET"
                : a.source === "private"
                  ? "PRIVATE ROOM"
                  : "ORIGINAL ARENA"}
            </span>
          </div>
          <button className="card-title" onClick={() => go(`/arena/${a.id}`)}>
            {a.title}
          </button>
          <Conviction a={a} compact />
          <div className="card-footer">
            <span className="avatar-stack">
              {a.members.slice(0, 3).map((id, i) => (
                <Avatar
                  key={id}
                  name={
                    data?.profiles.find((p) => p.id === id)?.name || "Member"
                  }
                  size={23}
                  index={i}
                />
              ))}
              <span>{a.members.length} minds</span>
            </span>
            <span>
              <Clock size={12} />
              {time(a.deadline)}
            </span>
          </div>
        </div>
      </article>
    );
  }
  const button = (label: string, fn: () => void, secondary = false) => (
    <button
      className={secondary ? "button secondary" : "button"}
      onClick={fn}
      disabled={busy}
    >
      {label}
    </button>
  );
  const pageHead = (
    kicker: string,
    title: string,
    description: string,
    action?: ReactNode,
  ) => (
    <div className="page-heading">
      <div>
        <div className="eyebrow accent">{kicker}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
  const memberName = (id: string) =>
    data?.profiles.find((p) => p.id === id)?.name || "Forecaster";
  function predictionForm(a: Arena, mindshift = false) {
    return (
      <form
        className="prediction-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const result = await perform(
            mindshift ? "mindshift" : "predict",
            {
              arenaId: a.id,
              side: f.get("side"),
              confidence: Number(f.get("confidence")),
              reason: f.get("reason"),
              stake: Number(f.get("stake") || 100),
            },
            mindshift
              ? "Mindshift recorded. Your original prediction is preserved."
              : "Prediction sealed. Your original conviction is now locked.",
          );
          if (result) setTab("Conviction");
        }}
      >
        <h3>
          {mindshift
            ? "Change your mind. Keep your history."
            : "Your conviction starts here."}
        </h3>
        <p>
          {mindshift
            ? "Explain what evidence changed your view. Original predictions remain the scoring benchmark."
            : "Submit independently. Nobody sees your answer until the group reveal."}
        </p>
        <div className="side-selector">
          <label>
            <input type="radio" name="side" value="YES" defaultChecked />
            <span className="yes">
              YES <TrendingUp size={16} />
            </span>
          </label>
          <label>
            <input type="radio" name="side" value="NO" />
            <span className="no">
              NO <TrendingDown size={16} />
            </span>
          </label>
        </div>
        <label className="field">
          Your confidence <span>50–99%</span>
          <input
            name="confidence"
            type="range"
            min="50"
            max="99"
            defaultValue="75"
            onInput={(e) => {
              const out = e.currentTarget.nextElementSibling;
              if (out) out.textContent = `${e.currentTarget.value}% confident`;
            }}
          />
          <output>75% confident</output>
        </label>
        {!mindshift && (
          <label className="field">
            Points commitment
            <select name="stake">
              <option value="100">100 points</option>
              <option value="50">50 points</option>
              <option value="10">10 points</option>
              <option value="250">250 points</option>
            </select>
          </label>
        )}
        <label className="field">
          {mindshift ? "What changed your mind?" : "What is your thesis?"}
          <textarea
            name="reason"
            minLength={mindshift ? 20 : 10}
            maxLength={3000}
            placeholder="The evidence I’m watching is…"
            required
            rows={3}
          />
        </label>
        <button className="button full" disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <Lock size={15} />
          )}{" "}
          {mindshift ? "Record mindshift" : "Seal my prediction"}
        </button>
        <small className="muted">
          {mindshift
            ? "Updates are timestamped and never overwrite the original."
            : "Points have no cash value. A SHA-256 receipt protects the original record."}
        </small>
      </form>
    );
  }
  function detail(a: Arena) {
    const mine = data?.predictions.find(
      (p) => p.userId === me?.id && p.arenaId === a.id,
    );
    const joined = a.members.includes(me?.id || "");
    return (
      <>
        <div className="breadcrumbs">
          <button onClick={() => go("/")}>Discover</button>
          <ChevronRight size={12} />
          <span>{a.group}</span>
        </div>
        <div className="detail-heading">
          <div className="detail-kicker">
            <Badge tone="orange">{a.category}</Badge>
            <Badge tone="green">{stageLabels[a.stage]}</Badge>
            {a.sample && <Badge>Illustrative arena</Badge>}
            {a.source === "polymarket" && <Badge>Imported reference</Badge>}
          </div>
          <h1>{a.title}</h1>
          <p>{a.description}</p>
          <div className="room-meta">
            <Avatar name={a.group} />
            <strong>{a.group}</strong>
            <span>·</span>
            <Users size={14} />
            <span>{a.members.length} minds</span>
            <span>·</span>
            <Clock size={14} />
            <span>{time(a.deadline)} remaining</span>
          </div>
        </div>
        <div className="detail-toolbar">
          <div className="tab-bar">
            {[
              "Conviction",
              "Path",
              "Evidence",
              "Oracle",
              "Research",
              "Sophia",
              "Results",
              "Rules",
            ].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
                {t === "Path" && <span>{a.path.length}</span>}
              </button>
            ))}
          </div>
          <div className="toolbar-actions">
            <button
              className="icon-button"
              title="Save template"
              onClick={() =>
                perform("template", { arenaId: a.id }, "Template saved")
              }
            >
              <Bookmark size={17} />
            </button>
            <button
              className="button small secondary"
              disabled={!!a.sample}
              onClick={() => invite(a)}
            >
              <LinkIcon size={14} />
              Invite
            </button>
          </div>
        </div>
        <div className="detail-layout">
          <div className="detail-main">
            {tab === "Research" && (
              <ResearchAgent
                arenaId={a.id}
                reports={data?.researchReports || []}
                refresh={load}
                canResearch={!!me && a.members.includes(me.id)}
              />
            )}
            {tab === "Oracle" && (
              <OracleChallenges
                arena={a}
                state={data!}
                user={me}
                act={perform}
              />
            )}
            {tab === "Conviction" && (
              <>
                {!a.sample && joined && me && (
                  <ChainArena
                    arena={a}
                    user={me}
                    refresh={load}
                    notify={setToast}
                    fail={setError}
                  />
                )}
                <section className="panel conviction-panel">
                  <div className="section-heading">
                    <div>
                      <div className="eyebrow">THE GROUP VS. THE CROWD</div>
                      <h2>Two convictions. One outcome.</h2>
                    </div>
                    <ShieldCheck size={23} className="accent" />
                  </div>
                  <div className="big-comparison">
                    <div>
                      <span className="muted">Original group</span>
                      <strong className="accent">
                        {a.snapshot ? Math.round(a.snapshot.share) : "—"}
                        <small>{a.snapshot ? "%" : " "}</small>
                      </strong>
                      <Badge tone="orange">
                        {a.snapshot
                          ? "Commitment-weighted YES"
                          : "Predictions are sealed"}
                      </Badge>
                    </div>
                    <span className="versus">vs.</span>
                    <div>
                      <span className="muted">
                        {a.source === "polymarket"
                          ? "Polymarket reference"
                          : "Crowd reference"}
                      </span>
                      <strong>
                        {a.crowd !== undefined ? Math.round(a.crowd) : "—"}
                        <small>{a.crowd !== undefined ? "%" : " "}</small>
                      </strong>
                      <Badge>Market-implied YES price</Badge>
                    </div>
                  </div>
                  <Conviction a={a} />
                  <div className="insight">
                    <Sparkles size={16} />
                    <span>
                      {a.snapshot && a.crowd !== undefined
                        ? `Your group is ${Math.abs(Math.round(a.snapshot.share - a.crowd))} percentage points ${a.snapshot.share >= a.crowd ? "more" : "less"} convinced than the crowd.`
                        : "Independent thinking first. The group’s conviction is revealed after the commitment window closes."}
                    </span>
                  </div>
                  {a.sample && (
                    <p className="fine-print">
                      Sample comparison, not a live quote. No trading volume or
                      liquidity is implied.
                    </p>
                  )}
                  {a.source === "polymarket" && (
                    <a
                      className="text-link"
                      href={a.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View original market and resolution rules{" "}
                      <ExternalLink size={13} />
                    </a>
                  )}
                </section>
                {!a.sample &&
                  (a.source === "polymarket" || a.marketAddress) && (
                    <MarketHistory
                      arena={a}
                      busy={busy}
                      canRefresh={joined}
                      refresh={() =>
                        perform(
                          "refresh-reference",
                          { arenaId: a.id },
                          "Market reference refreshed",
                        )
                      }
                    />
                  )}
                <section className="panel">
                  <div className="section-heading">
                    <h2>The minds behind the conviction</h2>
                    <span className="muted">{a.members.length} members</span>
                  </div>
                  {a.members.map((id, i) => {
                    const prediction = data?.predictions.find(
                      (p) => p.userId === id && p.arenaId === a.id,
                    );
                    return (
                      <div className="member-row" key={id}>
                        <Avatar name={memberName(id)} index={i} />
                        <div>
                          <strong>{memberName(id)}</strong>
                          <small>
                            {id === a.creatorId
                              ? "Arena creator"
                              : prediction
                                ? "Independent forecaster"
                                : "Has not submitted yet"}
                          </small>
                        </div>
                        {prediction?.revealed ? (
                          <>
                            <Badge
                              tone={
                                prediction.revealed.side === "YES"
                                  ? "green"
                                  : "red"
                              }
                            >
                              {prediction.revealed.side}
                            </Badge>
                            <span className="muted">
                              {prediction.revealed.confidence}%
                            </span>
                          </>
                        ) : (
                          <Badge>
                            {prediction ? (
                              <>
                                <Lock size={11} />
                                Sealed
                              </>
                            ) : (
                              "Waiting"
                            )}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </section>
                {mine?.revealed && (
                  <section className="panel">
                    <div className="section-heading">
                      <h2>Your conviction timeline</h2>
                      <Badge tone="orange">Mindshift</Badge>
                    </div>
                    <div className="timeline-entry">
                      <span className="timeline-dot" />
                      <div>
                        <strong>
                          Original · {mine.revealed.side} ·{" "}
                          {mine.revealed.confidence}% confidence
                        </strong>
                        <p>{mine.revealed.reason}</p>
                        <small>{new Date(mine.created).toLocaleString()}</small>
                      </div>
                    </div>
                    {mine.updates.map((u, i) => (
                      <div className="timeline-entry" key={i}>
                        <span className="timeline-dot" />
                        <div>
                          <strong>
                            {u.side} · {u.confidence}% confidence
                          </strong>
                          <p>{u.reason}</p>
                          <small>{new Date(u.created).toLocaleString()}</small>
                        </div>
                      </div>
                    ))}
                    {!a.resolution && predictionForm(a, true)}
                  </section>
                )}
              </>
            )}
            {tab === "Path" && (
              <>
                <ConsequenceChain
                  arena={a}
                  arenas={data!.arenas}
                  canCreate={joined && !a.sample}
                  create={() => {
                    setConsequenceParent(a);
                    setModal("create");
                  }}
                  open={(id) => go(`/arena/${id}`)}
                />
                <section className="panel path-panel">
                  <div className="section-heading">
                    <div>
                      <div className="eyebrow accent">
                        FROM THESIS TO POSSIBILITY
                      </div>
                      <h2>There’s more than one path.</h2>
                      <p className="muted">
                        Challenge the links, not just the final outcome.
                      </p>
                    </div>
                    <GitBranch size={26} />
                  </div>
                  <div className="path-root">
                    <span className="eyebrow">STARTING THESIS</span>
                    <h3>{a.title}</h3>
                  </div>
                  <div className="path-tree">
                    {a.path.map((n, i) => (
                      <div
                        key={n.id}
                        className={`path-node ${n.kind}`}
                        style={{ marginLeft: n.parentId ? 28 : 0 }}
                      >
                        <span className="path-junction" />
                        <div className="eyebrow">
                          {n.kind === "alternative"
                            ? "Alternative scenario"
                            : n.kind === "consequence"
                              ? "Then what?"
                              : "Catalyst"}{" "}
                          <span>{n.confidence}% confidence</span>
                        </div>
                        <h3>{n.title}</h3>
                        <div className="node-footer">
                          <span>{memberName(n.userId)}</span>
                          <button
                            onClick={() =>
                              perform("path-vote", { arenaId: a.id, id: n.id })
                            }
                          >
                            <ThumbsUp size={13} />
                            {n.votes.length}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form
                    className="inline-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      const v = new FormData(f);
                      if (
                        await perform(
                          "path",
                          {
                            arenaId: a.id,
                            title: v.get("title"),
                            kind: v.get("kind"),
                            confidence: Number(v.get("confidence")),
                            parentId: v.get("parentId") || undefined,
                          },
                          "Scenario added",
                        )
                      )
                        f.reset();
                    }}
                  >
                    <h3>Add a possible future</h3>
                    <input
                      name="title"
                      placeholder="What needs to happen next?"
                      minLength={5}
                      maxLength={180}
                      required
                    />
                    <div className="form-grid">
                      <select name="kind">
                        <option value="catalyst">Catalyst</option>
                        <option value="alternative">Alternative</option>
                        <option value="consequence">Consequence</option>
                      </select>
                      <select name="parentId">
                        <option value="">Starting thesis</option>
                        {a.path.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label="Confidence"
                        name="confidence"
                        type="number"
                        min="1"
                        max="99"
                        defaultValue="65"
                      />
                    </div>
                    <button className="button secondary" disabled={busy}>
                      <Plus size={15} />
                      Add branch
                    </button>
                  </form>
                </section>
              </>
            )}
            {tab === "Evidence" && (
              <>
                <div className="section-heading">
                  <div>
                    <div className="eyebrow accent">THESIS / ANTITHESIS</div>
                    <h2>Defend your conviction.</h2>
                  </div>
                </div>
                {a.evidence.map((e) => (
                  <section className="panel evidence-card" key={e.id}>
                    <div className="section-heading">
                      <Badge tone={e.side === "YES" ? "green" : "red"}>
                        The case for {e.side}
                      </Badge>
                      <small className="muted">{ago(e.created)}</small>
                    </div>
                    <h3>{e.title}</h3>
                    <p>{e.body}</p>
                    {e.url && (
                      <a
                        className="text-link"
                        href={e.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Read source <ExternalLink size={13} />
                      </a>
                    )}
                    <div className="evidence-footer">
                      <span>
                        <Avatar name={memberName(e.userId)} size={22} />
                        {memberName(e.userId)}
                      </span>
                      <div>
                        <button
                          onClick={() =>
                            perform("evidence-vote", {
                              arenaId: a.id,
                              id: e.id,
                              kind: "support",
                            })
                          }
                        >
                          <ThumbsUp size={14} />
                          {e.votes.length}
                        </button>
                        <button
                          onClick={() =>
                            perform("evidence-vote", {
                              arenaId: a.id,
                              id: e.id,
                              kind: "challenge",
                            })
                          }
                        >
                          <Flag size={14} />
                          {e.challenged.length}
                        </button>
                      </div>
                    </div>
                    <EvidenceDiscussion
                      evidence={e}
                      arenaId={a.id}
                      profiles={data!.profiles}
                      canPost={joined && !a.sample}
                      busy={busy}
                      act={perform}
                    />
                  </section>
                ))}
                <form
                  className="panel inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const f = new FormData(form);
                    if (
                      await perform(
                        "evidence",
                        {
                          arenaId: a.id,
                          side: f.get("side"),
                          title: f.get("title"),
                          body: f.get("body"),
                          url: f.get("url"),
                        },
                        "Evidence added",
                      )
                    )
                      form.reset();
                  }}
                >
                  <h3>Bring something to the table.</h3>
                  <div className="form-grid">
                    <input
                      name="title"
                      placeholder="Your argument in one line"
                      minLength={5}
                      maxLength={160}
                      required
                    />
                    <select name="side">
                      <option>YES</option>
                      <option>NO</option>
                    </select>
                  </div>
                  <textarea
                    name="body"
                    placeholder="The evidence, the assumption, and what would change your mind…"
                    minLength={15}
                    maxLength={3000}
                    required
                  />
                  <input
                    name="url"
                    type="url"
                    placeholder="https://source-of-your-evidence.com (optional)"
                  />
                  <button className="button" disabled={busy}>
                    Publish evidence
                  </button>
                </form>
              </>
            )}
            {tab === "Sophia" && (
              <section className="panel sophia-panel">
                <div className="eyebrow accent">THE SECOND CHAPTER</div>
                <h2>The event is only the beginning.</h2>
                <p>
                  Predicting the event and understanding the reaction are
                  different skills. This round measures the second.
                </p>
                {a.sophia ? (
                  <>
                    <div className="resolved-callout">
                      <CheckCircle2 size={18} />
                      <div>
                        Event resolved <strong>{a.resolution?.side}</strong>
                        <small>{a.resolution?.reason}</small>
                      </div>
                    </div>
                    <div className="sophia-price">
                      <span>{a.sophia.asset} / USD</span>
                      <strong>
                        {a.sophia.reference
                          ? new Intl.NumberFormat("en-US", {
                              style: "currency",
                              currency: "USD",
                            }).format(
                              Number(a.sophia.reference.price) *
                                10 ** a.sophia.reference.expo,
                            )
                          : "Awaiting valid observation"}
                      </strong>
                      <small>
                        Reference price · {a.sample ? "Illustrative" : "Pyth"} ·{" "}
                        {a.window / 60} minute window
                      </small>
                    </div>
                    {a.sophia.status === "PENDING" && (
                      <div className="notice">
                        <div>
                          <strong>
                            Waiting for a valid reference observation.
                          </strong>
                          <p>
                            Predictions open only after the timestamped
                            reference price has been verified.
                          </p>
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              perform(
                                "prime-sophia",
                                { arenaId: a.id },
                                "Reference observation verified",
                              )
                            }
                          >
                            Verify reference and open predictions
                          </button>
                        </div>
                      </div>
                    )}
                    <h3>Higher or lower after {a.window / 60} minutes?</h3>
                    <div className="sophia-choices">
                      {(["UP", "DOWN"] as const).map((side) => (
                        <button
                          key={side}
                          className={`direction ${side.toLowerCase()}`}
                          disabled={
                            busy ||
                            a.sophia?.status !== "OPEN" ||
                            a.sophia?.predictions.some(
                              (p) => p.userId === me?.id,
                            ) ||
                            Date.parse(a.sophia!.deadline) < Date.now()
                          }
                          onClick={() =>
                            perform(
                              "sophia",
                              { arenaId: a.id, side },
                              `${side} prediction recorded`,
                            )
                          }
                        >
                          {side === "UP" ? (
                            <TrendingUp size={28} />
                          ) : (
                            <TrendingDown size={28} />
                          )}
                          <strong>{side}</strong>
                          <span>
                            {side === "UP"
                              ? "Price increases"
                              : "Price decreases"}
                          </span>
                        </button>
                      ))}
                    </div>
                    {a.sophia.predictions.some((p) => p.userId === me?.id) && (
                      <div className="success-note">
                        <Check size={16} />
                        Your consequence prediction is locked:{" "}
                        {
                          a.sophia.predictions.find((p) => p.userId === me?.id)
                            ?.side
                        }
                      </div>
                    )}
                    <div className="data-row">
                      <span>Prediction deadline</span>
                      <strong>
                        {new Date(a.sophia.deadline).toLocaleString()}
                      </strong>
                    </div>
                    <div className="data-row">
                      <span>Settlement source</span>
                      <strong>
                        {a.sample
                          ? "Illustrative sample"
                          : "Pyth timestamped observations"}
                      </strong>
                    </div>
                    <div className="data-row">
                      <span>Tie / missing data</span>
                      <strong>Tie voids · missing data stays pending</strong>
                    </div>
                    <p className="fine-print">
                      Each prediction is scored independently. Asset movement
                      does not establish that the event caused it.
                    </p>
                    {!a.sample && (
                      <button
                        className="button secondary"
                        disabled={busy}
                        onClick={() =>
                          perform(
                            "settle",
                            { arenaId: a.id },
                            "Price observations verified and round settled",
                          )
                        }
                      >
                        Verify observations and settle
                      </button>
                    )}
                    <details className="advanced">
                      <summary>Advanced trading · Jupiter Perps</summary>
                      <p>
                        Leveraged trading is a separate instrument. In-app
                        execution is unavailable until a transaction provider is
                        configured and verified.
                      </p>
                      <a
                        href="https://jup.ag/perps"
                        target="_blank"
                        rel="noreferrer"
                        className="text-link"
                      >
                        Explore Jupiter Perps <ExternalLink size={13} />
                      </a>
                    </details>
                  </>
                ) : (
                  <Empty title="A new round follows resolution.">
                    The Sophia round opens after the original event resolves.
                    Its price source, window, and tie rules are published in
                    advance.
                  </Empty>
                )}
              </section>
            )}
            {tab === "Results" && (
              <section className="panel">
                <div className="eyebrow accent">
                  A RECORD OF WHAT YOU BELIEVED
                </div>
                <h2>Different skills. Separate scores.</h2>
                {a.resolution ? (
                  <>
                    <div className="result-banner">
                      <CheckCircle2 size={32} />
                      <div>
                        <small>EVENT OUTCOME</small>
                        <h2>{a.resolution.side}</h2>
                        <p>{a.resolution.reason}</p>
                      </div>
                    </div>
                    <div className="result-grid">
                      <div>
                        <small>Group Brier score</small>
                        <strong>
                          {a.snapshot
                            ? brier(
                                a.snapshot.share / 100,
                                a.resolution.side === "YES",
                              ).toFixed(4)
                            : "—"}
                        </strong>
                        <span>Original weighted conviction</span>
                      </div>
                      <div>
                        <small>Crowd Brier score</small>
                        <strong>
                          {(a.sample ? a.crowd : a.crowdClosing?.yes) !==
                          undefined
                            ? brier(
                                (a.sample ? a.crowd! : a.crowdClosing!.yes) /
                                  100,
                                a.resolution.side === "YES",
                              ).toFixed(4)
                            : "—"}
                        </strong>
                        <span>
                          {a.sample
                            ? "Illustrative reference snapshot"
                            : a.crowdClosing
                              ? "Frozen pre-resolution observation"
                              : "No eligible pre-resolution observation"}
                        </span>
                      </div>
                      <div>
                        <small>Sophia outcome</small>
                        <strong>{a.sophia?.result || "Pending"}</strong>
                        <span>Independent consequence score</span>
                      </div>
                    </div>
                    {a.sophia?.reference && a.sophia.ending && (
                      <div className="insight">
                        <TrendingUp size={18} />
                        <span>
                          {a.sophia.asset} moved{" "}
                          {(
                            ((Number(a.sophia.ending.price) *
                              10 ** a.sophia.ending.expo) /
                              (Number(a.sophia.reference.price) *
                                10 ** a.sophia.reference.expo) -
                              1) *
                            100
                          ).toFixed(2)}
                          % during the measurement window.
                        </span>
                      </div>
                    )}
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Forecaster</th>
                            <th>Event</th>
                            <th>Consequence</th>
                            <th>Confidence</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.predictions
                            .filter((p) => p.arenaId === a.id && p.revealed)
                            .map((p) => (
                              <tr key={p.id}>
                                <td>{memberName(p.userId)}</td>
                                <td>
                                  <Badge
                                    tone={
                                      p.revealed!.side === a.resolution!.side
                                        ? "green"
                                        : "red"
                                    }
                                  >
                                    {p.revealed!.side === a.resolution!.side
                                      ? "Correct"
                                      : "Incorrect"}
                                  </Badge>
                                </td>
                                <td>
                                  {a.sophia?.predictions.find(
                                    (s) => s.userId === p.userId,
                                  )?.side || "—"}
                                </td>
                                <td>{p.revealed!.confidence}%</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    <button
                      className="button secondary"
                      onClick={() => downloadReceipt(a)}
                    >
                      <FileText size={15} />
                      Download prediction receipt
                    </button>
                    <p className="fine-print">
                      Lower Brier scores are better. Forecast accuracy and
                      trading profitability are separate measurements.
                    </p>
                  </>
                ) : (
                  <Empty title="Reality gets the final word.">
                    This arena has not resolved. Your prediction history and
                    scores will appear here once its outcome is verified.
                  </Empty>
                )}
              </section>
            )}
            {tab === "Rules" && (
              <section className="panel rules-panel">
                <div className="eyebrow accent">CLEAR BEFORE YOU COMMIT</div>
                <h2>The rules of this arena.</h2>
                {me?.id === a.creatorId && !a.sample && (
                  <>
                    <ArenaInvitation arena={a} busy={busy} act={perform} />
                    <ArenaAnnouncements arena={a} act={perform} />
                  </>
                )}
                {[
                  ["YES condition", a.yesCondition],
                  ["NO condition", a.noCondition],
                  ["Resolution source", a.resolutionSource],
                  ["Event deadline", new Date(a.deadline).toLocaleString()],
                  [
                    "Commitment deadline",
                    new Date(a.commitDeadline).toLocaleString(),
                  ],
                  ["Minimum predictions", String(a.minimum)],
                  [
                    "Participation",
                    "Non-transferable points. No cash redemption.",
                  ],
                  [
                    "Sophia settlement",
                    `${a.asset}/USD · Pyth · ${a.window / 60} minutes. First valid update at or after each timestamp, within 60 seconds. Equal prices void the round; stale or missing data remains pending.`,
                  ],
                  [
                    "Resolution authority",
                    a.source === "private"
                      ? "Room creator proposes a result with evidence. Members can challenge within 24 hours."
                      : "An authorised resolver publishes the outcome and evidence. This is a controlled resolution process.",
                  ],
                  [
                    "Original conviction",
                    "The initial submission is encrypted until reveal, hashed for integrity, and never overwritten by later changes.",
                  ],
                ].map(([k, v]) => (
                  <div className="rule" key={k}>
                    <h4>{k}</h4>
                    <p>{v}</p>
                  </div>
                ))}
                {a.stage === "DISPUTED" && (
                  <section className="dispute-review">
                    <h3>Resolution under review</h3>
                    {a.disputes.map((d) => (
                      <div className="rule" key={d.id}>
                        <strong>{memberName(d.userId)}</strong>
                        <p>{d.reason}</p>
                        {d.url && (
                          <a
                            className="text-link"
                            href={d.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Review evidence <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    ))}
                    <form
                      className="inline-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        perform(
                          "review-dispute",
                          {
                            arenaId: a.id,
                            decision: f.get("decision"),
                            reason: f.get("reason"),
                          },
                          "Independent dispute review recorded",
                        );
                      }}
                    >
                      <label className="field">
                        Independent resolver decision
                        <select name="decision">
                          <option value="UPHOLD">
                            Uphold original resolution
                          </option>
                          <option value="VOID">
                            Void arena and reverse points awards
                          </option>
                        </select>
                      </label>
                      <label className="field">
                        Review reasoning
                        <textarea
                          name="reason"
                          minLength={20}
                          required
                          placeholder="Record the evidence and reason for this decision…"
                        />
                      </label>
                      <button className="button secondary" disabled={busy}>
                        Publish authorised review
                      </button>
                      <p className="fine-print">
                        Requires an independent verified wallet listed in
                        RESOLVER_WALLETS.
                      </p>
                    </form>
                  </section>
                )}
                {!!a.disputeReviews?.length && (
                  <section>
                    <h3>Permanent correction history</h3>
                    {a.disputeReviews.map((r, i) => (
                      <div className="rule" key={i}>
                        <h4>
                          {r.decision} · {new Date(r.at).toLocaleString()}
                        </h4>
                        <p>{r.reason}</p>
                        <small>Reviewed by {memberName(r.by)}</small>
                      </div>
                    ))}
                  </section>
                )}
                {a.resolution && !a.sample && a.stage !== "VOIDED" && (
                  <form
                    className="inline-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      perform(
                        "dispute",
                        {
                          arenaId: a.id,
                          reason: f.get("reason"),
                          url: f.get("url"),
                        },
                        "Resolution disputed. Settlement is paused.",
                      );
                    }}
                  >
                    <h3>Challenge the resolution</h3>
                    <textarea
                      name="reason"
                      minLength={20}
                      required
                      placeholder="Explain the conflicting evidence…"
                    />
                    <input
                      name="url"
                      type="url"
                      required
                      placeholder="https://evidence-source.com"
                    />
                    <button className="button secondary" disabled={busy}>
                      Submit dispute
                    </button>
                  </form>
                )}
                {!a.sample && !a.resolution && joined && (
                  <details className="advanced">
                    <summary>Resolution controls</summary>
                    <form
                      className="inline-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        perform(
                          "resolve",
                          {
                            arenaId: a.id,
                            side: f.get("side"),
                            reason: f.get("reason"),
                            url: f.get("url"),
                          },
                          "Event resolved. The Sophia round is open.",
                        );
                      }}
                    >
                      <select name="side">
                        <option>YES</option>
                        <option>NO</option>
                      </select>
                      <textarea
                        name="reason"
                        minLength={20}
                        required
                        placeholder="Explain the verified outcome…"
                      />
                      <input
                        name="url"
                        type="url"
                        required
                        placeholder="https://official-resolution-evidence.com"
                      />
                      <button className="button" disabled={busy}>
                        Publish resolution with evidence
                      </button>
                    </form>
                    <button
                      className="text-link"
                      onClick={() =>
                        perform(
                          "void",
                          { arenaId: a.id },
                          "Arena voided and points returned",
                        )
                      }
                    >
                      Void an expired unrevealed round
                    </button>
                  </details>
                )}
              </section>
            )}
          </div>
          <aside className="detail-aside">
            {a.sample ? (
              <section className="panel join-panel">
                <div className="eyebrow accent">LEARNING EXAMPLE</div>
                <h2>See how conviction unfolds.</h2>
                <p>
                  This is a read-only example. Remix the question below to
                  invite your own circle and start a fresh record.
                </p>
              </section>
            ) : !joined ? (
              <section className="panel join-panel">
                <div className="eyebrow accent">YOUR CIRCLE IS WAITING</div>
                <h2>Have a different take?</h2>
                <p>
                  Join the room, bring your reasoning, and put your forecasting
                  skills to the test.
                </p>
                <button
                  className="button full"
                  disabled={busy}
                  onClick={() =>
                    perform("join", { arenaId: a.id }, "You joined the arena")
                  }
                >
                  Join this arena
                </button>
              </section>
            ) : a.stage === "COMMITMENT_OPEN" && !mine ? (
              predictionForm(a)
            ) : (
              <section className="panel">
                <div className="eyebrow accent">YOUR POSITION</div>
                <h3>
                  {mine
                    ? mine.revealed
                      ? `${mine.revealed.side} · ${mine.revealed.confidence}% confidence`
                      : "Sealed. Independent. Yours."
                    : "You’re part of this circle."}
                </h3>
                <p className="muted">
                  {mine
                    ? "Your original conviction is preserved. Evidence can evolve. History stays."
                    : "Explore the Path and share your evidence while this event unfolds."}
                </p>
                {mine && (
                  <>
                    <div className="data-row">
                      <span>Committed</span>
                      <strong>{mine.stake} points</strong>
                    </div>
                    <div className="proof">
                      <ShieldCheck size={16} />
                      <span>
                        SHA-256 commitment<code>{mine.hash}</code>
                        {mine.proofSignature ? (
                          <a
                            className="text-link"
                            href={`https://explorer.solana.com/tx/${mine.proofSignature}?cluster=devnet`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            On-chain proof <ExternalLink size={12} />
                          </a>
                        ) : (
                          me?.wallet &&
                          mine.hash !== "sample-record" && (
                            <button
                              className="text-link"
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  const { anchorPrediction } =
                                    await import("@/lib/wallet");
                                  const signature = await anchorPrediction(
                                    mine.hash,
                                  );
                                  await request("/api/chain", {
                                    action: "proof",
                                    predictionId: mine.id,
                                    signature,
                                  });
                                  await load();
                                  setToast("Solana commitment proof verified");
                                } catch (e) {
                                  setError((e as Error).message);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Anchor proof on devnet
                            </button>
                          )
                        )}
                      </span>
                    </div>
                    {mine.revealed && (
                      <button
                        className="text-link"
                        onClick={async () => {
                          const payload = JSON.stringify(mine.revealed);
                          const digest = await crypto.subtle.digest(
                            "SHA-256",
                            new TextEncoder().encode(payload),
                          );
                          const h = Array.from(new Uint8Array(digest))
                            .map((v) => v.toString(16).padStart(2, "0"))
                            .join("");
                          setToast(
                            mine.hash === h
                              ? "Original commitment verified"
                              : "This is an illustrative sample record",
                          );
                        }}
                      >
                        Verify original prediction <ShieldCheck size={13} />
                      </button>
                    )}
                  </>
                )}
                {a.stage === "COMMITMENT_OPEN" && !a.sample && (
                  <button
                    className="button secondary full"
                    disabled={busy}
                    onClick={() =>
                      perform(
                        "reveal",
                        { arenaId: a.id },
                        "Group conviction revealed",
                      )
                    }
                  >
                    Reveal eligible predictions
                  </button>
                )}
              </section>
            )}
            <section className="panel compact-panel">
              <h3>The arena journey</h3>
              <div className="journey">
                {[
                  ["Group conviction", "Independent answers. Shared reveal."],
                  ["Crowd challenge", "Compare your circle with the market."],
                  ["Path", "Explore how the future unfolds."],
                  ["Sophia", "Predict what happens next."],
                ].map(([title, desc], i) => (
                  <div
                    key={title}
                    className={i === 0 || a.snapshot ? "complete" : ""}
                  >
                    <span>
                      {i === 0 ? (
                        <Lock size={13} />
                      ) : i === 1 ? (
                        <Users size={13} />
                      ) : i === 2 ? (
                        <GitBranch size={13} />
                      ) : (
                        <OrbitIcon size={13} />
                      )}
                    </span>
                    <div>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel compact-panel">
              <h3>Make it your own.</h3>
              <p className="muted">
                Same question. A different circle. Fork this arena and start a
                fresh conviction.
              </p>
              <button
                className="button secondary full"
                disabled={busy}
                onClick={async () => {
                  const result = await perform(
                    "fork",
                    { arenaId: a.id },
                    "Private arena created",
                  );
                  if (result) go(`/arena/${result.id}`);
                }}
              >
                <GitBranch size={15} />
                Remix arena
              </button>
            </section>
            <section className="panel protocol-panel">
              <div>
                <Mark size={22} />
                <span>Built for Solana</span>
              </div>
              <p>
                Points are available now. Devnet PREDICT actions use your wallet
                and actual verified protocol state.
              </p>
              <button className="text-link" onClick={() => go("/integrations")}>
                View integration status <ChevronRight size={13} />
              </button>
            </section>
          </aside>
        </div>
      </>
    );
  }
  async function downloadReceipt(a: Arena) {
    const p = data?.predictions.find(
      (p) => p.arenaId === a.id && p.userId === me?.id,
    );
    const { downloadReceiptSvg } = await import("@/lib/receipt");
    downloadReceiptSvg(a, p, me?.name || "Independent forecaster");
  }

  return (
    <div className="app-shell">
      <aside
        id="primary-navigation"
        className={`sidebar ${mobile ? "show" : ""}`}
        role={mobile ? "dialog" : undefined}
        aria-modal={mobile ? true : undefined}
        aria-label="Navigation"
      >
        <button
          className="brand"
          aria-label="Sophia home"
          onClick={() => go("/")}
        >
          <BrandLogo />
        </button>
        <button className="workspace-switch" onClick={() => go("/groups")}>
          <span className="workspace-avatar">S</span>
          <div>
            <strong>The open arena</strong>
            <small>Your forecasting workspace</small>
          </div>
          <ChevronRight size={14} />
        </button>
        <span className="nav-label">THE ARENA</span>
        <nav aria-label="Arena navigation">
          {nav.map(({ label, path: p, icon: Icon }) => (
            <button
              key={p}
              className={path === p ? "active" : ""}
              aria-current={path === p ? "page" : undefined}
              onClick={() => go(p)}
            >
              <Icon size={18} />
              {label}
              {label === "Sophia rounds" && (
                <span className="nav-count">
                  {data?.arenas.filter((a) => a.stage === "SOPHIA_OPEN")
                    .length || 0}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="nav-divider" />
        <span className="nav-label">
          YOUR COLLECTIVE
          <button title="Create a group" onClick={() => open("group")}>
            <Plus size={14} />
          </button>
        </span>
        <nav aria-label="Collective navigation">
          <button
            className={path === "/groups" ? "active" : ""}
            onClick={() => go("/groups")}
          >
            <Users size={18} />
            Groups
          </button>
          <button
            className={path === "/leagues" ? "active" : ""}
            onClick={() => go("/leagues")}
          >
            <Trophy size={18} />
            Seasons & leagues
          </button>
          <button
            className={path === "/battles" ? "active" : ""}
            onClick={() => go("/battles")}
          >
            <Swords size={18} />
            Group battles
          </button>
          <button
            className={path === "/radar" ? "active" : ""}
            onClick={() => go("/radar")}
          >
            <CalendarDays size={18} />
            Event radar
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="sidebar-examples"
            onClick={() => {
              switchExamples(!examples);
              go("/");
            }}
          >
            <FileText size={15} />
            {examples ? "Return to workspace" : "Explore examples"}
          </button>
          <div className="sidebar-note">
            <span className="tiny-orbit">✳</span>
            <strong>
              Good instincts deserve
              <br />a track record.
            </strong>
            <p>Build your prediction DNA.</p>
            <button onClick={() => (me ? go("/profile") : open("onboard"))}>
              Explore your profile <ChevronRight size={14} />
            </button>
          </div>
          <button
            className="sidebar-profile"
            onClick={() => (me ? go("/profile") : open("onboard"))}
          >
            <Avatar name={me?.name || "Your name"} size={33} />
            <div>
              <strong>{me?.name || "Your next great call"}</strong>
              <small>
                {me
                  ? `${me.points.toLocaleString()} points`
                  : "Join the collective"}
              </small>
            </div>
            <Settings size={15} />
          </button>
        </div>
      </aside>
      {mobile && (
        <div className="sidebar-scrim" onClick={() => setMobile(false)} />
      )}
      <main className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              aria-expanded={mobile}
              aria-controls="primary-navigation"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <span className="topbar-page">
              {arena
                ? "Arena room"
                : nav.find((n) => n.path === path)?.label ||
                  {
                    "/groups": "Your collective",
                    "/battles": "Group battles",
                    "/radar": "Event radar",
                    "/profile": "Prediction DNA",
                    "/integrations": "Connections",
                  }[path] ||
                  "Discover"}
            </span>
            <span className="topbar-divider" />
            <span className="topbar-motto">
              Independent forecasts. Shared perspective.
            </span>
          </div>
          <div className="topbar-right">
            <span className={`sync-status sync-${connection}`} role="status">
              <i />
              {connection === "live"
                ? "Connected"
                : connection === "connecting"
                  ? "Connecting"
                  : "Reconnecting"}
            </span>
            <span className="network">
              <span />
              Solana devnet
            </span>
            <button
              className="icon-button notifications"
              aria-label="View activity"
              onClick={() => go("/activity")}
            >
              <Bell size={18} />
            </button>
            <button
              className="wallet-button"
              onClick={() => (me ? connectWallet() : open("onboard"))}
            >
              <Wallet size={15} />
              {me?.wallet && walletName
                ? `${me.wallet.slice(0, 4)}…${me.wallet.slice(-4)}`
                : "Connect wallet"}
            </button>
          </div>
        </header>
        <div className="content">
          {examples && (
            <div className="example-mode" role="status">
              <Info size={17} />
              <div>
                <strong>You’re exploring examples</strong>
                <span>
                  Illustrative rooms and profiles are included for learning.
                  Your real workspace stays separate.
                </span>
              </div>
              <button
                className="button secondary"
                onClick={() => switchExamples(false)}
              >
                Return to workspace
              </button>
            </div>
          )}
          {loadError && (
            <div className="error-banner" role="alert">
              <Info size={16} />
              <span>
                {data
                  ? loadError
                  : "We couldn’t load your workspace. Please try again."}
              </span>
              <button className="text-link" onClick={load}>
                Retry
              </button>
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <Info size={16} />
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}
          {!data ? (
            <div className="loading">
              <Mark size={50} />
              <h2>
                {loadError
                  ? "Let’s get you reconnected."
                  : "Opening your workspace."}
              </h2>
              {!loadError && <LoaderCircle className="spin" size={22} />}
            </div>
          ) : (
            <>
              {path === "/" && (
                <>
                  <div className="discover-heading">
                    <div>
                      <div className="eyebrow">
                        INDEPENDENT THINKING, ON RECORD.
                      </div>
                      <h1>
                        What’s your <em>conviction?</em>
                      </h1>
                      <p>Forecast together. Keep your own perspective.</p>
                    </div>
                    <div className="heading-actions">
                      <button
                        className="button secondary"
                        onClick={() => open("import")}
                      >
                        <LinkIcon size={15} />
                        Import market
                      </button>
                      <button className="button" onClick={() => open("create")}>
                        <Plus size={17} />
                        Create arena
                      </button>
                    </div>
                  </div>
                  {!examples && (
                    <WorkspaceStart
                      state={data}
                      user={me || null}
                      create={() => open("create")}
                      explore={() => switchExamples(true)}
                      open={(id) => go(`/arena/${id}`)}
                    />
                  )}
                  <DiscoverFeature
                    arena={
                      data.arenas.find(
                        (a) =>
                          a.snapshot && a.crowd !== undefined && !a.resolution,
                      ) || data.arenas[0]
                    }
                    open={(id) => go(`/arena/${id}`)}
                    guide={() => go("/integrations")}
                  />
                  <div className="feed-layout" id="arena-feed">
                    <section className="arena-feed">
                      <div className="section-heading feed-title">
                        <h2>
                          Explore the arenas
                          <span className="count">{filtered.length}</span>
                        </h2>
                        <button
                          className="text-link"
                          onClick={() => {
                            setCategory("All arenas");
                            setFilter("All arenas");
                            setSearch("");
                          }}
                        >
                          View all arenas <ChevronRight size={13} />
                        </button>
                      </div>
                      <div className="category-tabs">
                        {categories.map((c) => (
                          <button
                            key={c}
                            onClick={() => setCategory(c)}
                            className={category === c ? "active" : ""}
                            aria-pressed={category === c}
                          >
                            {c === "All arenas" && <Compass size={14} />} {c}
                          </button>
                        ))}
                      </div>
                      <div className="feed-controls">
                        <div className="feed-filter">
                          <button
                            className={filter === "All arenas" ? "active" : ""}
                            onClick={() => setFilter("All arenas")}
                          >
                            <Flame size={14} />
                            All
                          </button>
                          <button
                            className={
                              filter === "Closing soon" ? "active" : ""
                            }
                            onClick={() => setFilter("Closing soon")}
                          >
                            <Clock size={14} />
                            Closing soon
                          </button>
                          <button
                            className={
                              filter === "Group forming" ? "active" : ""
                            }
                            onClick={() => setFilter("Group forming")}
                          >
                            <Users size={14} />
                            Group forming
                          </button>
                        </div>
                        <label className="search-box">
                          <Search size={14} />
                          <input
                            aria-label="Search arenas"
                            placeholder="Search arenas"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="arena-grid">
                        {filtered
                          .filter(
                            (a) =>
                              a.visibility === "public" ||
                              a.sample ||
                              a.members.includes(me?.id || ""),
                          )
                          .map(card)}
                      </div>
                      {!filtered.length && (
                        <Empty
                          title={
                            search ||
                            category !== "All arenas" ||
                            filter !== "All arenas"
                              ? "No arenas match these filters."
                              : "The next question could be yours."
                          }
                          action={
                            <div className="empty-actions">
                              {button("Create a question", () =>
                                open("create"),
                              )}
                              <button
                                className="button secondary"
                                onClick={() => switchExamples(true)}
                              >
                                Explore examples
                              </button>
                            </div>
                          }
                        >
                          {search ||
                          category !== "All arenas" ||
                          filter !== "All arenas"
                            ? "Try another category or clear your search."
                            : "Public arenas will appear here as the community creates them. Your invitation-only rooms live in My arenas."}
                        </Empty>
                      )}
                    </section>
                    <aside className="discover-aside">
                      <section className="sophia-teaser">
                        <div className="teaser-top">
                          <span className="sophia-icon">
                            <OrbitIcon size={20} />
                          </span>
                          <Badge tone="violet">SECOND-ORDER THINKING</Badge>
                        </div>
                        <h3>
                          Right about the event.
                          <br />
                          But what happens <em>next?</em>
                        </h3>
                        <p>
                          The Sophia round tests a different kind of foresight.
                        </p>
                        <button onClick={() => go("/sophia")}>
                          Explore Sophia rounds <ChevronRight size={14} />
                        </button>
                        <div className="teaser-line">
                          <span>EVENT</span>
                          <i />
                          <OrbitIcon size={16} />
                          <i />
                          <span>CONSEQUENCE</span>
                        </div>
                      </section>
                      <section className="aside-section">
                        <div className="section-heading">
                          <h3>Meet the collectives</h3>
                          <Users size={15} />
                        </div>
                        {data.groups.slice(0, 3).map((g, i) => (
                          <button
                            className="collective-item"
                            key={g.id}
                            onClick={() => go("/groups")}
                          >
                            <span className={`group-symbol group-symbol-${i}`}>
                              {i === 0 ? (
                                <Swords size={20} />
                              ) : (
                                <Globe size={20} />
                              )}
                            </span>
                            <div>
                              <strong>{g.name}</strong>
                              <small>
                                {g.members.length} independent minds
                              </small>
                            </div>
                            <ChevronRight size={14} />
                          </button>
                        ))}
                        <button
                          className="text-link"
                          onClick={() => go("/battles")}
                        >
                          Challenge another circle <ChevronRight size={13} />
                        </button>
                      </section>
                      <section className="aside-section">
                        <div className="section-heading">
                          <h3>Inside the arena</h3>
                          <Activity size={15} />
                        </div>
                        {data.activity.slice(0, 3).map((e, i) => (
                          <button
                            className="mini-activity"
                            key={e.id}
                            onClick={() =>
                              go(
                                e.arenaId ? `/arena/${e.arenaId}` : "/activity",
                              )
                            }
                          >
                            <Avatar
                              name={memberName(e.userId)}
                              size={25}
                              index={i}
                            />
                            <div>
                              <p>
                                <strong>
                                  {memberName(e.userId).split(" ")[0]}
                                </strong>{" "}
                                {e.text}
                              </p>
                              <small>
                                {ago(e.created)}
                                {data.profiles.find((p) => p.id === e.userId)
                                  ?.sample
                                  ? " · Sample activity"
                                  : ""}
                              </small>
                            </div>
                          </button>
                        ))}
                      </section>
                      <div className="aside-footer">
                        <Mark size={19} />
                        <p>
                          The group. The crowd.
                          <br />
                          The individual.
                        </p>
                        <span>THINK BEYOND THE OUTCOME.</span>
                      </div>
                    </aside>
                  </div>
                </>
              )}
              {path.startsWith("/arena/") &&
                (arena ? (
                  detail(arena)
                ) : (
                  <Empty title="An invitation opens this door.">
                    This room may be private or the link may have changed. Ask a
                    member for its invitation.
                  </Empty>
                ))}
              {path === "/my-arenas" && (
                <>
                  {pageHead(
                    "YOUR CONVICTION, IN MOTION",
                    "My arenas",
                    "Every call you made. Every future you’re following.",
                    button("Create arena", () => open("create")),
                  )}
                  <div className="tab-bar roomy">
                    {[
                      "All",
                      "Created",
                      "Joined",
                      "Awaiting resolution",
                      "Sophia available",
                      "Completed",
                      "Saved templates",
                    ].map((f) => (
                      <button
                        key={f}
                        onClick={() => setMyFilter(f)}
                        className={myFilter === f ? "active" : ""}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {!me ? (
                    <Empty
                      title="Your first call is waiting."
                      action={button("Join Sophia", () => open("onboard"))}
                    >
                      Create a profile to keep your predictions and rooms
                      together.
                    </Empty>
                  ) : (
                    <div className="arena-grid wide">{myArenas.map(card)}</div>
                  )}
                  {me && !myArenas.length && (
                    <Empty
                      title={
                        myFilter === "Saved templates"
                          ? "Keep a question for later."
                          : "No arenas in this view yet."
                      }
                      action={button("Discover arenas", () => go("/"))}
                    >
                      Join a room or create a circle of your own.
                    </Empty>
                  )}
                </>
              )}
              {path === "/paths" && (
                <>
                  {pageHead(
                    "EXPLORE THE POSSIBLE",
                    "The future has branches.",
                    "Follow the catalysts, challenge assumptions, and build a better thesis.",
                  )}
                  <div className="path-explorer-grid">
                    {data.arenas
                      .filter((a) => a.path.length)
                      .map((a) => (
                        <button
                          className="panel path-preview"
                          key={a.id}
                          onClick={() => {
                            go(`/arena/${a.id}`);
                            setTab("Path");
                          }}
                        >
                          <Badge tone="orange">{a.category}</Badge>
                          <h2>{a.title}</h2>
                          <div className="mini-path">
                            {a.path.slice(0, 3).map((n) => (
                              <div key={n.id}>
                                <i />
                                <span>{n.title}</span>
                                <strong>{n.confidence}%</strong>
                              </div>
                            ))}
                          </div>
                          <span className="text-link">
                            Explore {a.path.length} branches{" "}
                            <GitBranch size={14} />
                          </span>
                        </button>
                      ))}
                  </div>
                  {!data.arenas.some((a) => a.path.length) && (
                    <Empty
                      title="A thesis starts with a question."
                      action={button("Create a question", () => open("create"))}
                    >
                      Create or join an arena, then map the catalysts and
                      alternative outcomes in its Path tab.
                    </Empty>
                  )}
                </>
              )}
              {path === "/sophia" && (
                <>
                  {pageHead(
                    "PREDICT BEYOND THE OUTCOME",
                    "The second chapter.",
                    "Being right about an event is only half the story. Anticipate its consequences.",
                  )}
                  <div className="sophia-intro panel">
                    <OrbitIcon size={48} />
                    <div>
                      <h2>What happens after “what happens”?</h2>
                      <p>
                        Separate predictions. Defined price windows. Independent
                        scores. You can play without opening a leveraged
                        position.
                      </p>
                    </div>
                  </div>
                  <div className="arena-grid wide">
                    {data.arenas.filter((a) => a.sophia).map(card)}
                  </div>
                  {!data.arenas.some((a) => a.sophia) && (
                    <Empty
                      title="The next chapter follows the result."
                      action={button("Find an arena", () => go("/"))}
                    >
                      After an event resolves, its creator can open a separate
                      asset-price forecast with a verified reference.
                    </Empty>
                  )}
                </>
              )}
              {path === "/leaderboard" && (
                <>
                  {pageHead(
                    "REPUTATION, EARNED",
                    "Great calls leave a record.",
                    "Ranked by forecasting quality. Never by how much someone spends.",
                  )}
                  <div className="tab-bar roomy">
                    {[
                      "Overall",
                      "Event forecasting",
                      "Sophia forecasting",
                      "Groups",
                    ].map((r) => (
                      <button
                        key={r}
                        className={rank === r ? "active" : ""}
                        onClick={() => setRank(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <div className="notice">
                    <Info size={15} />
                    {examples
                      ? "Example forecasters are included for learning."
                      : "Rankings use resolved forecasts from real participants."}{" "}
                    Your ranking appears after your first resolved prediction.
                  </div>
                  <div className="panel table-wrap">
                    <table className="leaderboard-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>
                            {rank === "Groups" ? "Collective" : "Forecaster"}
                          </th>
                          <th>Event accuracy</th>
                          <th>Sophia accuracy</th>
                          <th>Brier score</th>
                          <th>Sample size</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rank === "Groups"
                          ? data.groups.map((g, i) => {
                              const aa = data.arenas.filter(
                                (a) =>
                                  a.group === g.name &&
                                  a.resolution &&
                                  a.snapshot,
                              );
                              const score = aa.length
                                ? aa.reduce(
                                    (v, a) =>
                                      v +
                                      brier(
                                        a.snapshot!.share / 100,
                                        a.resolution!.side === "YES",
                                      ),
                                    0,
                                  ) / aa.length
                                : null;
                              return (
                                <tr key={g.id}>
                                  <td>{i + 1}</td>
                                  <td>
                                    <Avatar name={g.name} />
                                    {g.name}
                                  </td>
                                  <td>—</td>
                                  <td>—</td>
                                  <td>{score?.toFixed(4) || "—"}</td>
                                  <td>{aa.length} resolved</td>
                                </tr>
                              );
                            })
                          : data.profiles
                              .map((p) => ({ p, s: stats(data, p.id) }))
                              .filter(({ s }) => s.event.n || s.sophia.n)
                              .sort((a, b) =>
                                rank === "Sophia forecasting"
                                  ? (b.s.sophia.value || 0) -
                                    (a.s.sophia.value || 0)
                                  : (a.s.brier ?? 1) - (b.s.brier ?? 1),
                              )
                              .map(({ p, s }, i) => (
                                <tr key={p.id}>
                                  <td>
                                    <span className={`rank-number rank-${i}`}>
                                      {i < 3 ? <Trophy size={18} /> : i + 1}
                                    </span>
                                  </td>
                                  <td>
                                    <Avatar name={p.name} index={i} />
                                    <div>
                                      <strong>{p.name}</strong>
                                      <small>
                                        {p.sample
                                          ? "Sample forecaster"
                                          : "Independent forecaster"}
                                      </small>
                                    </div>
                                  </td>
                                  <td>{pct(s.event.value)}</td>
                                  <td>{pct(s.sophia.value)}</td>
                                  <td>{s.brier?.toFixed(4) || "—"}</td>
                                  <td>
                                    {s.event.n} events · {s.sophia.n} Sophia
                                  </td>
                                </tr>
                              ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="fine-print">
                    Small samples are displayed explicitly. Category titles
                    require at least 20 resolved forecasts. Statistical
                    calibration requires more evidence than a win/loss ratio.
                  </p>
                  {!data.predictions.some(
                    (p) =>
                      p.revealed &&
                      data.arenas.find((a) => a.id === p.arenaId)?.resolution,
                  ) && (
                    <Empty
                      title="A record is earned, one result at a time."
                      action={button("Make your first call", () => go("/"))}
                    >
                      Once an arena resolves, eligible original forecasts appear
                      here with their scores and sample sizes.
                    </Empty>
                  )}
                </>
              )}
              {path === "/activity" && (
                <>
                  {pageHead(
                    "THE COLLECTIVE, UNFOLDING",
                    "Inside the arena.",
                    "The calls, challenges, and changes that move your circle forward.",
                  )}
                  <div className="panel activity-list">
                    {data.activity.map((e, i) => (
                      <button
                        key={e.id}
                        className="activity-row"
                        onClick={() =>
                          go(e.arenaId ? `/arena/${e.arenaId}` : "/groups")
                        }
                      >
                        <Avatar
                          name={memberName(e.userId)}
                          index={i}
                          size={39}
                        />
                        <div>
                          <p>
                            <strong>{memberName(e.userId)}</strong> {e.text}
                          </p>
                          <span>
                            {data.arenas.find((a) => a.id === e.arenaId)
                              ?.title || "Your collective"}
                          </span>
                          <small>
                            {ago(e.created)}
                            {data.profiles.find((p) => p.id === e.userId)
                              ?.sample
                              ? " · Illustrative activity"
                              : ""}
                          </small>
                        </div>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                  {!data.activity.length && (
                    <Empty
                      title="Your collective’s story starts here."
                      action={button("Start an arena", () => open("create"))}
                    >
                      New rooms, sealed forecasts, evidence, and results will
                      appear as your circle participates.
                    </Empty>
                  )}
                </>
              )}
              {path === "/leagues" && (
                <Leagues state={data} user={me || null} act={perform} />
              )}
              {path === "/groups" && (
                <>
                  {pageHead(
                    "INDEPENDENT MINDS. SHARED CONVICTION.",
                    "Find your circle.",
                    "A group is more than a chat. Build a collective forecasting record.",
                    button("Create a group", () => open("group")),
                  )}
                  <div className="group-grid">
                    {data.groups.map((g, i) => (
                      <section className="panel group-card" key={g.id}>
                        <div className={`group-symbol group-symbol-${i}`}>
                          <Users size={30} />
                        </div>
                        <h2>{g.name}</h2>
                        <p>{g.description}</p>
                        <div className="avatar-stack">
                          {g.members.slice(0, 5).map((id, j) => (
                            <Avatar key={id} name={memberName(id)} index={j} />
                          ))}
                          <span>{g.members.length} members</span>
                        </div>
                        <div className="group-actions">
                          {(g.ownerId || g.members[0]) === me?.id && (
                            <GroupConnections groupId={g.id} />
                          )}
                          <button
                            className="button secondary full"
                            disabled={
                              g.members.includes(me?.id || "") ||
                              busy ||
                              !!data.profiles.find(
                                (p) => p.id === (g.ownerId || g.members[0]),
                              )?.sample
                            }
                            onClick={() =>
                              perform(
                                "group-join",
                                { id: g.id },
                                `You joined ${g.name}`,
                              )
                            }
                          >
                            {data.profiles.find(
                              (p) => p.id === (g.ownerId || g.members[0]),
                            )?.sample ? (
                              "Example collective"
                            ) : g.members.includes(me?.id || "") ? (
                              <>
                                <Check size={15} />
                                Your collective
                              </>
                            ) : (
                              "Join the collective"
                            )}
                          </button>
                        </div>
                      </section>
                    ))}
                  </div>
                  {!data.groups.length && (
                    <Empty
                      title="Bring the people whose thinking you trust."
                      action={button("Start a collective", () => open("group"))}
                    >
                      Create a group to build a shared forecasting record,
                      connect your chat, and challenge another circle.
                    </Empty>
                  )}
                  <CommunityIntelligence state={data} />
                  <section className="panel integrations-banner">
                    <MessageSquare size={30} />
                    <div>
                      <h2>One circle. Wherever you talk.</h2>
                      <p>
                        Telegram Mini App, Discord Activity, and the web share
                        the same prediction engine.
                      </p>
                    </div>
                    <button
                      className="button secondary"
                      onClick={() => go("/integrations")}
                    >
                      Platform connections
                    </button>
                  </section>
                </>
              )}
              {path === "/battles" && (
                <>
                  {pageHead(
                    "THE CIRCLE VS. THE CIRCLE",
                    "Conviction meets competition.",
                    "Challenge another group on the same question. Compare original forecasts after resolution.",
                    button("Issue a challenge", () => open("battle")),
                  )}
                  {data.battles.map((b) => {
                    const ga = data.groups.find((g) => g.id === b.groupA),
                      gb = data.groups.find((g) => g.id === b.groupB),
                      a = data.arenas.find((a) => a.id === b.arenaId);
                    return (
                      <section className="panel battle-card" key={b.id}>
                        <div className="section-heading">
                          <Badge tone="orange">GROUP VS. GROUP</Badge>
                          <Badge>{b.status}</Badge>
                        </div>
                        <div className="battle-versus">
                          <div>
                            <span className="group-symbol">
                              <Swords size={28} />
                            </span>
                            <h2>{ga?.name}</h2>
                            <small>{ga?.members.length} forecasters</small>
                          </div>
                          <strong>VS</strong>
                          <div>
                            <span className="group-symbol group-symbol-1">
                              <Globe size={28} />
                            </span>
                            <h2>{gb?.name}</h2>
                            <small>{gb?.members.length} forecasters</small>
                          </div>
                        </div>
                        <button
                          className="battle-question"
                          onClick={() => go(`/arena/${b.arenaId}`)}
                        >
                          {a?.title}
                          <ChevronRight size={17} />
                        </button>
                        {b.status === "OPEN" &&
                          gb?.members.includes(me?.id || "") && (
                            <button
                              className="button"
                              onClick={() =>
                                perform(
                                  "battle-accept",
                                  { id: b.id },
                                  "Challenge accepted",
                                )
                              }
                            >
                              Accept challenge
                            </button>
                          )}
                        <BattleScore state={data} battle={b} />
                        <p className="fine-print">
                          Group standings use members’ preserved original
                          predictions and Brier scores. Participation and sample
                          sizes are shown separately.
                        </p>
                      </section>
                    );
                  })}
                </>
              )}
              {path === "/radar" && (
                <>
                  {pageHead(
                    "THE NEXT CATALYST IS ALREADY COMING",
                    "Keep tomorrow in view.",
                    "Explore upcoming deadlines and turn an event into a shared conviction.",
                    button("Create an arena", () => open("create")),
                  )}
                  <SourceRadar
                    signedIn={!!me}
                    importEvent={(url) => {
                      setImportUrl(url);
                      open("import");
                    }}
                  />
                  <div className="panel radar-list">
                    {[...data.arenas]
                      .filter((a) => Date.parse(a.deadline) > Date.now())
                      .sort(
                        (a, b) =>
                          Date.parse(a.deadline) - Date.parse(b.deadline),
                      )
                      .map((a) => (
                        <button
                          className="radar-row"
                          key={a.id}
                          onClick={() => go(`/arena/${a.id}`)}
                        >
                          <div className="date-block">
                            <span>
                              {new Date(a.deadline).toLocaleDateString("en", {
                                month: "short",
                              })}
                            </span>
                            <strong>{new Date(a.deadline).getDate()}</strong>
                          </div>
                          <div>
                            <Badge>{a.category}</Badge>
                            <h3>{a.title}</h3>
                            <small>
                              {a.group}
                              {a.sample ? " · Illustrative event" : ""}
                            </small>
                          </div>
                          <span>{time(a.deadline)}</span>
                          <ChevronRight size={17} />
                        </button>
                      ))}
                  </div>
                </>
              )}
              {path === "/profile" &&
                (!me ? (
                  <Empty
                    title="Your conviction has a signature."
                    action={button("Create your profile", () =>
                      open("onboard"),
                    )}
                  >
                    Start building your prediction DNA.
                  </Empty>
                ) : (
                  (() => {
                    const s = stats(data, me.id);
                    return (
                      <>
                        <section className="profile-hero">
                          <div>
                            <Avatar name={me.name} size={82} />
                            <div>
                              <div className="eyebrow accent">
                                YOUR PREDICTION DNA
                              </div>
                              <h1>{me.name}</h1>
                              <p>
                                {me.bio ||
                                  "An independent mind. A record in the making."}
                              </p>
                              <small>
                                Joined{" "}
                                {new Date(me.joined).toLocaleDateString("en", {
                                  month: "long",
                                  year: "numeric",
                                })}
                              </small>
                            </div>
                          </div>
                          <button
                            className="button secondary"
                            onClick={() => open("settings")}
                          >
                            Edit profile
                          </button>
                        </section>
                        <div className="stat-grid">
                          {[
                            [
                              "Total predictions",
                              s.total,
                              "Independent original forecasts",
                            ],
                            [
                              "Event accuracy",
                              pct(s.event.value),
                              `${s.event.n} resolved predictions`,
                            ],
                            [
                              "Sophia accuracy",
                              pct(s.sophia.value),
                              `${s.sophia.n} resolved rounds`,
                            ],
                            [
                              "Points",
                              me.points.toLocaleString(),
                              "Non-transferable reputation points",
                            ],
                          ].map(([k, v, n]) => (
                            <section className="panel stat" key={k}>
                              <span>{k}</span>
                              <strong>{v}</strong>
                              <small>{n}</small>
                            </section>
                          ))}
                        </div>
                        <div className="profile-columns">
                          <section className="panel">
                            <h2>A reputation with dimensions.</h2>
                            <div className="dna-chart">
                              {[
                                ["Accuracy", s.event.value],
                                ["Calibration", s.calibration],
                                ["Conviction", s.participation],
                                ["Adaptability", s.adaptability],
                                ["Research", s.research],
                              ].map(([k, v]) => (
                                <div key={String(k)}>
                                  <span>{k}</span>
                                  <div>
                                    <i
                                      style={{
                                        width: `${typeof v === "number" ? v * 100 : 0}%`,
                                      }}
                                    />
                                  </div>
                                  <strong>
                                    {typeof v === "number"
                                      ? pct(v)
                                      : "Not enough data"}
                                  </strong>
                                </div>
                              ))}
                            </div>
                            <p className="fine-print">
                              Calibration compares confidence bins with actual
                              YES outcomes after 20 resolved forecasts.
                              Adaptability is the share of at least 5 updates
                              that improved the forecast’s Brier score. Research
                              shows community support after 10 reactions,
                              excluding your own votes. These dimensions never
                              rewrite your original score.
                            </p>
                            <div className="data-row">
                              <span>Prediction streak · UTC days</span>
                              <strong>
                                {s.streak} {s.streak === 1 ? "day" : "days"}
                              </strong>
                            </div>
                            <div className="earned-titles">
                              {s.titles.length ? (
                                s.titles.map((title) => (
                                  <Badge key={title} tone="orange">
                                    {title}
                                  </Badge>
                                ))
                              ) : (
                                <span className="muted">
                                  Titles are earned with resolved history.
                                  Category titles require at least 20 forecasts.
                                </span>
                              )}
                            </div>
                          </section>
                          <section className="panel">
                            <h2>Your categories</h2>
                            {categories.slice(1, 6).map((c) => {
                              const records = s.categories.filter(
                                (r) => r.category === c,
                              );
                              return (
                                <div className="data-row" key={c}>
                                  <span>{c}</span>
                                  <strong>
                                    {records.length
                                      ? pct(
                                          records.filter((r) => r.correct)
                                            .length / records.length,
                                        )
                                      : "—"}{" "}
                                    <small>({records.length})</small>
                                  </strong>
                                </div>
                              );
                            })}
                          </section>
                        </div>
                        <div className="profile-connections">
                          <details className="settings-disclosure">
                            <summary>
                              <span>
                                <LinkIcon size={18} />
                                <span>
                                  <strong>Connected accounts</strong>
                                  <small>
                                    Bring your Telegram and Discord history
                                    together
                                  </small>
                                </span>
                              </span>
                              <ChevronDown size={17} />
                            </summary>
                            <AccountLinks />
                          </details>
                          <details className="settings-disclosure">
                            <summary>
                              <span>
                                <FileText size={18} />
                                <span>
                                  <strong>Developer access</strong>
                                  <small>
                                    Manage scoped access keys and integrations
                                  </small>
                                </span>
                              </span>
                              <ChevronDown size={17} />
                            </summary>
                            <DeveloperKeys />
                          </details>
                        </div>
                        <section className="panel">
                          <h2>Public prediction history</h2>
                          {data.predictions.filter((p) => p.userId === me.id)
                            .length ? (
                            data.predictions
                              .filter((p) => p.userId === me.id)
                              .map((p) => {
                                const a = data.arenas.find(
                                  (a) => a.id === p.arenaId,
                                );
                                return (
                                  <button
                                    key={p.id}
                                    className="history-row"
                                    onClick={() => go(`/arena/${p.arenaId}`)}
                                  >
                                    <div>
                                      <strong>{a?.title}</strong>
                                      <small>
                                        {new Date(p.created).toLocaleString()}
                                      </small>
                                    </div>
                                    <Badge
                                      tone={
                                        p.revealed?.side === "YES"
                                          ? "green"
                                          : "neutral"
                                      }
                                    >
                                      {p.revealed?.side || "Sealed"}
                                    </Badge>
                                    <ChevronRight size={14} />
                                  </button>
                                );
                              })
                          ) : (
                            <Empty title="Make a call worth remembering.">
                              Your original predictions and their eventual
                              outcomes will live here.
                            </Empty>
                          )}
                        </section>
                      </>
                    );
                  })()
                ))}
              {path === "/integrations" && (
                <>
                  {pageHead(
                    "CONNECTED WITH INTENTION",
                    "The engine behind the arena.",
                    "Clear boundaries between social predictions, reference markets, and actual on-chain actions.",
                  )}
                  <div className="integration-grid">
                    {[
                      {
                        name: "Points engine",
                        status: "Available",
                        desc: "Persistent rooms, sealed predictions, evidence, Path, independent scoring, groups and reputation.",
                      },
                      {
                        name: "PREDICT pm-AMM",
                        status: "Devnet · wallet required",
                        desc: "SDK 0.2.0. Actual commitment vaults, market reads, wallet-signed transactions, and protocol settlement. Points never pretend to represent LP ownership.",
                      },
                      {
                        name: "Polymarket",
                        status: "Public market import",
                        desc: "Import original rules and current reference odds through the Gamma API. Imported markets remain external instruments.",
                      },
                      {
                        name: "Pyth price observations",
                        status: services.pyth
                          ? "API key configured"
                          : "Server API key required",
                        desc: "Timestamped prices, confidence checks, freshness validation, and deterministic settlement. Missing data never becomes an invented outcome.",
                      },
                      {
                        name: "Jupiter Perps",
                        status: "External only",
                        desc: "Advanced leveraged trading is separate from the UP/DOWN game. In-app execution is not enabled.",
                      },
                      {
                        name: "Solana proofs",
                        status: "Wallet required",
                        desc: "Hash receipts are verifiable locally. Anchoring requires an explicit devnet memo transaction; no private reasoning is published.",
                      },
                    ].map((c, i) => (
                      <section className="panel integration-card" key={c.name}>
                        <div className="section-heading">
                          {i === 0 ? (
                            <Target size={26} />
                          ) : i === 1 ? (
                            <Layers3 size={26} />
                          ) : i === 2 ? (
                            <Globe size={26} />
                          ) : (
                            <OrbitIcon size={26} />
                          )}
                          <Badge tone={i === 0 ? "green" : "orange"}>
                            {c.status}
                          </Badge>
                        </div>
                        <h2>{c.name}</h2>
                        <p>{c.desc}</p>
                        {i === 1 && (
                          <button
                            className="button secondary"
                            onClick={() => open("wallet")}
                          >
                            Connect your wallet
                          </button>
                        )}
                      </section>
                    ))}
                  </div>
                  <section className="panel">
                    <h2>Your community. Every platform.</h2>
                    <p className="muted">
                      Platform credentials are configured by the deployment
                      owner. The same backend serves web rooms, Telegram Mini
                      Apps, and Discord Activities.
                    </p>
                    <div className="platform-grid">
                      <div>
                        <MessageSquare size={24} />
                        <h3>Telegram Mini App</h3>
                        <p>
                          Server-verified initData. Shared conviction rooms. Bot
                          deep links and room invitations.
                        </p>
                        {process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME ? (
                          <a
                            className="button secondary"
                            href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open Telegram
                          </a>
                        ) : (
                          <Badge>Bot credentials not configured</Badge>
                        )}
                      </div>
                      <div>
                        <Users size={24} />
                        <h3>Discord Activity</h3>
                        <p>
                          Shared web client, authenticated interactions, group
                          commands, and embedded room entry.
                        </p>
                        <Badge>
                          {process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID
                            ? "Application configured"
                            : "Application credentials not configured"}
                        </Badge>
                      </div>
                    </div>
                  </section>
                  <section className="panel">
                    <h2>Run a real devnet market</h2>
                    <p className="muted">
                      The PREDICT integration tools use only test USDC. Preview
                      a transaction, simulate it, sign with your wallet, then
                      verify its on-chain result.
                    </p>
                    <ProtocolTools
                      user={me}
                      notify={setToast}
                      fail={setError}
                    />
                  </section>
                </>
              )}
            </>
          )}
        </div>
        <footer className="page-footer">
          <span>© {new Date().getFullYear()} Sophia</span>
          <a href="/brand">
            Conviction, on record.{" "}
            <span className="brand-footer-link">
              Brand assets <ArrowUpRight size={11} />
            </span>
          </a>
          <button onClick={() => go("/integrations")}>
            Points first · Built on Solana
          </button>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => !busy && setModal(null)}>
          <section
            className={`modal ${modal === "create" ? "modal-wide" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={modal === "onboard" ? "Join Sophia" : modal}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="Close dialog"
              disabled={busy}
              onClick={() => setModal(null)}
            >
              <X size={19} />
            </button>
            {error && (
              <div className="error-banner" role="alert">
                {error}
              </div>
            )}
            {modal === "onboard" && (
              <>
                <Mark size={42} />
                <div className="eyebrow accent">
                  YOUR FIRST GREAT CALL STARTS HERE
                </div>
                <h2>Welcome to the collective.</h2>
                <p>
                  Pick a name. Bring an independent mind. Your first 1,000
                  points are on us.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    setBusy(true);
                    try {
                      await request("/api/session", { name: f.get("name") });
                      await load();
                      setModal(onboardingDestination.current);
                      onboardingDestination.current = null;
                      setToast("Welcome to Sophia. Make your first call.");
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label className="field">
                    Your display name
                    <input
                      name="name"
                      autoFocus
                      placeholder="What should your circle call you?"
                      minLength={2}
                      maxLength={40}
                      required
                    />
                  </label>
                  <button className="button full" disabled={busy}>
                    Enter the arena
                  </button>
                </form>
                <p className="fine-print">
                  No wallet needed for points. Connect one when you choose an
                  on-chain action.
                </p>
              </>
            )}
            {modal === "create" && (
              <CreateArena
                userId={me!.id}
                parent={consequenceParent}
                busy={busy}
                onSubmit={async (v) => {
                  const result = await perform(
                    "create",
                    v,
                    "Your arena is ready. Invite your circle.",
                  );
                  if (result) {
                    setModal(null);
                    go(`/arena/${result.id}`);
                    return true;
                  }
                  return false;
                }}
              />
            )}
            {modal === "import" && (
              <>
                <div className="eyebrow accent">
                  BRING THE MARKET TO YOUR CIRCLE
                </div>
                <h2>
                  Same question.
                  <br />
                  Your own conviction.
                </h2>
                <p>
                  Import a real Polymarket market. Preserve the source rules and
                  form an independent group view.
                </p>
                <form
                  className="inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const result = await perform(
                      "import",
                      { url: f.get("url"), group: f.get("group") },
                      "Market imported",
                    );
                    if (result) {
                      setModal(null);
                      go(`/arena/${result.id}`);
                    }
                  }}
                >
                  <label className="field">
                    Polymarket event URL
                    <input
                      name="url"
                      type="url"
                      placeholder="https://polymarket.com/event/…"
                      defaultValue={importUrl}
                      required
                    />
                  </label>
                  <label className="field">
                    Your circle
                    <input
                      name="group"
                      placeholder="The Contrarians"
                      minLength={2}
                      maxLength={60}
                      required
                    />
                  </label>
                  <button className="button full" disabled={busy}>
                    {busy
                      ? "Reading the source market…"
                      : "Import and create a private room"}
                  </button>
                </form>
                <p className="fine-print">
                  This creates a social prediction room, not a duplicate
                  Polymarket trading instrument.
                </p>
              </>
            )}
            {modal === "group" && (
              <>
                <div className="eyebrow accent">A NEW COLLECTIVE</div>
                <h2>
                  Find strength in
                  <br />
                  different perspectives.
                </h2>
                <form
                  className="inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await perform(
                        "group-create",
                        {
                          name: f.get("name"),
                          description: f.get("description"),
                        },
                        "Collective created",
                      )
                    ) {
                      setModal(null);
                      go("/groups");
                    }
                  }}
                >
                  <label className="field">
                    Group name
                    <input
                      name="name"
                      minLength={2}
                      maxLength={60}
                      placeholder="The Independent Minds"
                      required
                    />
                  </label>
                  <label className="field">
                    What brings you together?
                    <textarea
                      name="description"
                      minLength={3}
                      maxLength={500}
                      placeholder="Our shared curiosity is…"
                      required
                    />
                  </label>
                  <button className="button full" disabled={busy}>
                    Create collective
                  </button>
                </form>
              </>
            )}
            {modal === "battle" && (
              <>
                <div className="eyebrow accent">
                  A FRIENDLY DIFFERENCE OF OPINION
                </div>
                <h2>Challenge the other circle.</h2>
                <form
                  className="inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await perform(
                        "battle",
                        {
                          groupA: f.get("groupA"),
                          groupB: f.get("groupB"),
                          arenaId: f.get("arenaId"),
                        },
                        "Challenge issued",
                      )
                    ) {
                      setModal(null);
                      go("/battles");
                    }
                  }}
                >
                  <label className="field">
                    Your collective
                    <select name="groupA" required>
                      <option value="">Select your group</option>
                      {data?.groups
                        .filter((g) => g.members.includes(me?.id || ""))
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="field">
                    Your opponent
                    <select name="groupB" required>
                      <option value="">Choose a collective</option>
                      {data?.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    The question
                    <select name="arenaId">
                      {data?.arenas
                        .filter((a) => !a.resolution)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button className="button full" disabled={busy}>
                    Issue challenge
                  </button>
                </form>
              </>
            )}
            {modal === "wallet" && (
              <>
                <div className="eyebrow accent">SOLANA DEVNET</div>
                <h2>
                  Your wallet.
                  <br />
                  Your signature.
                </h2>
                <p>
                  Connect a Wallet Standard-compatible Solana wallet. A signed
                  message verifies ownership; it does not move funds.
                </p>
                {wallets.length ? (
                  wallets.map((w) => (
                    <button
                      className="wallet-option"
                      key={w.name}
                      disabled={busy}
                      onClick={w.connect}
                    >
                      <img src={w.icon} alt="" width="28" height="28" />
                      {w.name}
                      <ChevronRight size={16} />
                    </button>
                  ))
                ) : (
                  <div className="notice">
                    No compatible wallet detected. Install Phantom, Solflare, or
                    another Wallet Standard wallet, then refresh discovery.
                  </div>
                )}
                <button
                  className="button secondary full"
                  onClick={connectWallet}
                >
                  Refresh wallet discovery
                </button>
                {walletName && (
                  <button
                    className="button secondary full"
                    onClick={async () => {
                      const { disconnectWallet } = await import("@/lib/wallet");
                      await disconnectWallet();
                      setWalletName("");
                      setModal(null);
                      setToast(
                        "Wallet disconnected. Your points profile stays signed in.",
                      );
                    }}
                  >
                    Disconnect wallet
                  </button>
                )}
                <p className="fine-print">
                  Points participation works without a wallet. Never share a
                  seed phrase or private key.
                </p>
              </>
            )}
            {modal === "settings" && (
              <>
                <div className="eyebrow accent">YOUR PUBLIC IDENTITY</div>
                <h2>Make it yours.</h2>
                <form
                  className="inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await perform(
                        "profile",
                        { name: f.get("name"), bio: f.get("bio") },
                        "Profile updated",
                      )
                    )
                      setModal(null);
                  }}
                >
                  <label className="field">
                    Display name
                    <input
                      name="name"
                      defaultValue={me?.name}
                      minLength={2}
                      maxLength={40}
                      required
                    />
                  </label>
                  <label className="field">
                    Bio
                    <textarea
                      name="bio"
                      defaultValue={me?.bio}
                      maxLength={300}
                    />
                  </label>
                  <button className="button full" disabled={busy}>
                    Save profile
                  </button>
                </form>
                <button
                  className="text-link logout"
                  onClick={async () => {
                    await request("/api/session", undefined, "DELETE");
                    await load();
                    setModal(null);
                    setToast("Signed out");
                  }}
                >
                  <LogOut size={15} />
                  Sign out of this device
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function ProtocolTools({
  user,
  notify,
  fail,
}: {
  user: Profile | null | undefined;
  notify: (s: string) => void;
  fail: (s: string) => void;
}) {
  const [address, setAddress] = useState(""),
    [result, setResult] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  async function run(kind: string) {
    setBusy(true);
    try {
      if (kind === "read") {
        const r = await request("/api/actions", {
          action: "market-read",
          data: { address },
        });
        setResult(r.result);
        return;
      }
      const { protocolAction } = await import("@/lib/wallet");
      const r = await protocolAction(kind, address);
      setResult(r);
      notify("Devnet action verified");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="protocol-tools">
      <label className="field">
        PREDICT market or vault address
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Solana devnet account address"
        />
      </label>
      <div className="protocol-buttons">
        <button
          className="button secondary"
          disabled={busy || !user}
          onClick={() => run("read")}
        >
          Read market
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("create-vault")}
        >
          Create devnet vault
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("commit-yes")}
        >
          Commit 1 mUSDC YES
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("commit-no")}
        >
          Commit 1 mUSDC NO
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("launch")}
        >
          Launch eligible vault
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("buy-yes")}
        >
          Buy YES · 1 mUSDC
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("buy-no")}
        >
          Buy NO · 1 mUSDC
        </button>
        <button
          className="button secondary"
          disabled={busy || !user?.wallet}
          onClick={() => run("claim")}
        >
          Claim winnings
        </button>
      </div>
      {busy && (
        <p className="muted">
          Preparing transaction and waiting for your wallet…
        </p>
      )}
      {result !== null && (
        <pre className="code-result">{JSON.stringify(result, null, 2)}</pre>
      )}
      <p className="fine-print">
        Actions require an explicit transaction review and wallet approval.
        Devnet funds have no real value. Market creation and trading do not
        alter points records.
      </p>
    </div>
  );
}
