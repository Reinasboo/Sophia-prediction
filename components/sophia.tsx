"use client";
import { formatDateTime } from "@/lib/format";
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
  Target,
  Radio,
  FileText,
} from "lucide-react";
import type { State, Arena, Profile, Prediction, Side } from "@/lib/domain";
import { stats, brier } from "@/lib/domain";
import { ChainArena } from "./chain-arena";
import { TransactionCenter } from "./transaction-center";
import { MarketNetwork } from "./market-network";
import {
  MARKET_DIMENSIONS,
  DIMENSION_COPY,
  networkRoot,
  networkMembers,
  type MarketDimension,
} from "@/lib/market-network";
import { formatUsdc } from "@/lib/usdc";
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
import { NetworkHero, featuredNetwork, marketState } from "./network-hero";
import { MarketArt } from "./market-art";
import { Positions } from "./positions";
import { betCard, usdcLabel } from "@/lib/bet-card";
import { WorkspaceStart } from "./workspace-start";
import { CreateArena } from "./create-arena";
import { MarketHistory } from "./market-history";
import { EvidenceDiscussion } from "./evidence-discussion";
import { ConsequenceChain } from "./consequence-chain";
import { ArenaInvitation } from "./arena-invitation";
import { InvitationLanding } from "./invitation-landing";
import { ArenaShare } from "./arena-share";
import { invitationCode } from "@/lib/invitation-links";
import { BrandLogo } from "./brand-logo";
import { Mark, ArenaArt } from "./art";
type AppState = State & { me: Profile | null; publicOrigin?: string };
type Modal =
  | "onboard"
  | "create"
  | "import"
  | "group"
  | "battle"
  | "wallet"
  | "settings"
  | "invite"
  | null;
const categories = [
  "All markets",
  "Crypto",
  "Sports",
  "Economics",
  "Technology",
  "Gaming",
  "Culture",
  "Politics",
];
const stageLabels: Record<string, string> = {
  COMMITMENT_OPEN: "Predictions open",
  LIVE: "Predictions revealed",
  EVENT_PENDING_RESOLUTION: "Awaiting resolution",
  SOPHIA_OPEN: "Sophia round",
  COMPLETED: "Completed",
  DISPUTED: "Under dispute",
  VOIDED: "Voided",
};
function stageLabel(arena: Arena, now: number) {
  if (
    arena.currency === "USDC" &&
    arena.stage === "COMMITMENT_OPEN" &&
    !arena.vaultAddress &&
    Date.parse(arena.commitDeadline) > now
  )
    return "Needs a USDC pool";
  if (
    !arena.resolution &&
    arena.stage !== "VOIDED" &&
    Date.parse(arena.deadline) <= now
  )
    return "Awaiting result";
  if (
    arena.currency === "USDC" &&
    arena.marketAddress &&
    !arena.resolution &&
    arena.stage !== "DISPUTED" &&
    arena.stage !== "VOIDED"
  )
    return "Trading open";
  if (
    arena.currency === "USDC" &&
    arena.vaultAddress &&
    !arena.marketAddress &&
    arena.stage !== "VOIDED" &&
    !arena.resolution
  )
    return now < Date.parse(arena.commitDeadline)
      ? "Funding open"
      : "Awaiting launch";
  if (
    arena.stage === "COMMITMENT_OPEN" &&
    Date.parse(arena.commitDeadline) <= now
  )
    return "Ready for review";
  return stageLabels[arena.stage];
}
const nav = [
  { label: "Discover", path: "/", icon: Compass },
  { label: "My markets", path: "/my-arenas", icon: Layers3 },
  { label: "Market networks", path: "/networks", icon: GitBranch },
  { label: "Transactions", path: "/transactions", icon: Wallet },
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
          Group prediction{" "}
          <strong>
            {share === undefined
              ? a.forecastVisibility === "open"
                ? "Pending"
                : "Sealed"
              : `${Math.round(share)}%`}{" "}
            {share === undefined ? (
              a.forecastVisibility !== "open" && <Lock size={11} />
            ) : (
              <small>YES</small>
            )}
          </strong>
        </span>
        <span>
          Market prediction{" "}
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
            {a.sample ? "Illustrative crowd reference" : "Market YES price"}
          </span>
        </div>
      )}
    </div>
  );
}
export default function Sophia() {
  const [reactionAmount, setReactionAmount] = useState("1");
  const [data, setData] = useState<AppState | null>(null),
    [path, setPath] = useState("/"),
    [modal, setModal] = useState<Modal>(null),
    [category, setCategory] = useState("All markets"),
    [search, setSearch] = useState(""),
    [importUrl, setImportUrl] = useState(""),
    [filter, setFilter] = useState("All markets"),
    [tab, setTab] = useState("Conviction"),
    [moreTabs, setMoreTabs] = useState(false),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rank, setRank] = useState("Overall"),
    [myFilter, setMyFilter] = useState("All"),
    [walletName, setWalletName] = useState(""),
    [wallets, setWallets] = useState<
      {
        name: string;
        icon: string;
        detail: string;
        connect: () => Promise<void>;
      }[]
    >([]);
  const [services, setServices] = useState<Record<string, boolean>>({});
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const [storage, setStorage] = useState("sqlite");
  const [examples, setExamples] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [shareArenaId, setShareArenaId] = useState<string>();
  const [consequenceParent, setConsequenceParent] = useState<Arena>();
  const [networkDimension, setNetworkDimension] = useState<MarketDimension>();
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
    setInviteCode(invitationCode(location.pathname, location.search));
    load();
    const pop = () => {
      setPath(location.pathname);
      setInviteCode(invitationCode(location.pathname, location.search));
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
      if (!document.hidden) {
        load();
        window.dispatchEvent(new Event("sophia-workspace-revision"));
      }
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
          "button:not(:disabled),a[href],summary",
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
    setInviteCode(null);
    history.pushState({}, "", p);
    setPath(p);
    setMobile(false);
    setTab("Conviction");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const me = data?.me;
  useEffect(() => {
    // A Telegram or Discord Mini App can reload; keep a phone-wallet connection made earlier.
    if (!me?.wallet || walletName) return;
    import("@/lib/wallet").then(
      async ({ restoreRelayWallet, restoreBurnerWallet }) => {
        const restored =
          restoreRelayWallet(me.wallet) ||
          (await restoreBurnerWallet(me.wallet));
        if (restored) setWalletName(restored);
      },
    );
  }, [me?.wallet, walletName]);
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
      let pendingKey: string | undefined;
      if (action === "predict" || action === "sophia") {
        const layer = action === "predict" ? "event" : "sophia";
        pendingKey = `sophia:usdc:${me.id}:${payload.arenaId}:${layer}`;
        const saved = localStorage.getItem(pendingKey);
        if (saved) {
          payload = JSON.parse(saved);
          setToast(
            "Retrying your confirmed USDC prediction. No new payment requested.",
          );
        } else {
          const { result: intent } = await request("/api/actions", {
            action: "funding-check",
            data: { ...payload, layer },
          });
          const { protocolAction } = await import("@/lib/wallet");
          const tx = await protocolAction(
            payload.side === "YES" || payload.side === "UP"
              ? "commit-yes"
              : "commit-no",
            intent.vaultAddress,
            undefined,
            String(payload.amount),
            (submitted) =>
              localStorage.setItem(
                pendingKey!,
                JSON.stringify({ ...payload, signature: submitted.signature }),
              ),
            intent.wallet,
            { arenaId: String(payload.arenaId), layer, prediction: payload },
          );
          payload = { ...payload, signature: tx.signature };
          // The transaction journal already saved this confirmed original atomically.
          localStorage.removeItem(pendingKey);
          await load();
          if (success) setToast(success);
          return tx;
        }
      }
      if (action === "resolve") {
        const current = data?.arenas.find((a) => a.id === payload.arenaId);
        if (current?.currency === "USDC") {
          if (!current.vaultAddress || !current.marketAddress)
            throw Error("Launch this USDC market before resolving it");
          if (
            String(payload.reason || "").trim().length < 20 ||
            !/^https:\/\//.test(String(payload.url || ""))
          )
            throw Error(
              "Add an HTTPS source and at least 20 characters explaining the outcome before signing",
            );
          const state = await request("/api/chain", {
            action: "read",
            arenaId: current.id,
          });
          if (!state.market?.resolved) {
            const { protocolAction } = await import("@/lib/wallet");
            const tx = await protocolAction(
              payload.side === "YES" ? "resolve-yes" : "resolve-no",
              current.vaultAddress,
              undefined,
              "1",
              undefined,
              me.wallet,
              {
                arenaId: current.id,
                layer: "event",
                resolution: {
                  url: String(payload.url),
                  reason: String(payload.reason),
                },
              },
            );
            await load();
            if (success) setToast(success);
            return tx;
          }
        }
      }
      const { result } = await request("/api/actions", {
        action,
        data: payload,
      });
      if (pendingKey) localStorage.removeItem(pendingKey);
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
    if (m === "create") {
      setConsequenceParent(undefined);
      setNetworkDimension(undefined);
    }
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
      setToast("Join this market to get its invitation link");
      return;
    }
    setShareArenaId(a.id);
    setModal("invite");
  };
  useEffect(() => {
    if (!me) return;
    if (invitationCode(location.pathname, location.search)) return;
    const launch = new URLSearchParams(location.search);
    if (launch.has("create") || launch.has("import")) {
      setModal(launch.has("create") ? "create" : "import");
      history.replaceState({}, "", location.pathname);
      return;
    }
  }, [me?.id, load]);
  const joinedInvitation = useCallback(
    (id: string) => {
      setInviteCode(null);
      history.replaceState({}, "", `/arena/${id}`);
      setPath(`/arena/${id}`);
      setModal(null);
      setToast("You’re in. Read the rules and make your prediction.");
      load();
    },
    [load],
  );
  const connectWallet = async () => {
    try {
      const { walletOptions } = await import("@/lib/wallet");
      const found = walletOptions();
      setWallets(
        found.map((w) => ({
          name: w.name,
          icon: w.icon,
          detail: w.detail,
          connect: async () => {
            setBusy(true);
            try {
              const name = await w.connect();
              setWalletName(name);
              await load();
              setModal(null);
              setToast("Wallet ownership verified on Solana devnet");
              // Someone arriving from a chat bet usually has no devnet funds. In Telegram and
              // Discord, claim test USDC for them once per wallet; elsewhere the button stays manual.
              const { currentHost } = await import("@/lib/host");
              const flag = `sophia-faucet:${me?.id || "me"}`;
              if (
                (currentHost() !== "browser" ||
                  name === "Instant test wallet") &&
                !localStorage.getItem(flag)
              ) {
                localStorage.setItem(flag, String(Date.now()));
                fetch("/api/wallet/faucet", { method: "POST" })
                  .then(async (r) => {
                    const j = await r.json();
                    if (r.ok)
                      setToast(
                        `Wallet verified, and ${Number(j.amount).toLocaleString("en-US")} test USDC is on its way. It has no real value.`,
                      );
                  })
                  .catch(() => {});
              }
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
      (category === "All markets" || a.category === category) &&
      (!search ||
        `${a.title} ${a.group} ${a.category}`
          .toLowerCase()
          .includes(search.toLowerCase())) &&
      (filter === "All markets" ||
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
    const saved = !!data?.templates.some((t) => t.arena.id === a.id);
    const root = a.parentArenaId ? networkRoot(a, data?.arenas || []) : null;
    const relation = root
      ? {
          event: "Outcome of",
          action: "Response to",
          consequence: "Consequence of",
          correlation: "Combination in",
        }[a.marketDimension || "event"]
      : null;
    const state = marketState(a, clock);
    const hasSignal = a.snapshot?.share !== undefined || a.crowd !== undefined;
    return (
      <article className="arena-card market-card" key={a.id}>
        <div className="market-art-frame" onClick={() => go(`/arena/${a.id}`)}>
          <MarketArt arena={a} arenas={data?.arenas || []} now={clock} />
        </div>
        <div className="market-card-body">
          <div className="market-card-head">
            <span className="market-card-context">
              {root ? (
                <>
                  {relation}{" "}
                  <button onClick={() => go(`/arena/${root.id}`)}>
                    {root.title}
                  </button>
                </>
              ) : networkMembers(a, data?.arenas || []).length > 1 ? (
                <>
                  Central event of{" "}
                  {networkMembers(a, data?.arenas || []).length - 1} connected
                  markets
                </>
              ) : (
                <>
                  {a.category}
                  {a.source === "polymarket" && " from Polymarket"}
                </>
              )}
            </span>
            <button
              className={`card-bookmark ${saved ? "saved" : ""}`}
              aria-label={`${saved ? "Saved" : "Save"} market: ${a.title}`}
              aria-pressed={saved}
              onClick={() =>
                perform(
                  saved ? "template-remove" : "template",
                  { arenaId: a.id },
                  saved
                    ? "Market removed from your templates"
                    : "Market saved to your templates",
                )
              }
            >
              <Bookmark size={15} />
            </button>
          </div>
          <button className="card-title" onClick={() => go(`/arena/${a.id}`)}>
            {a.title}
          </button>
          {hasSignal && <Conviction a={a} compact />}
          {(() => {
            // Funded USDC per side, from recorded funded predictions only.
            const pool = data ? betCard(data, a, clock) : null;
            if (!pool || pool.yesShare === null) return null;
            return (
              <div className="market-card-pool">
                <div className="market-card-pool-bar" aria-hidden="true">
                  <i
                    style={{
                      width: `${Math.max(3, Math.min(97, pool.yesShare * 100))}%`,
                    }}
                  />
                </div>
                <div className="market-card-pool-sides">
                  <span>YES {usdcLabel(pool.yes.atomic)}</span>
                  <span>NO {usdcLabel(pool.no.atomic)}</span>
                </div>
              </div>
            );
          })()}
          <div className="market-card-foot">
            <span className={`market-state ${state.tone}`}>{state.text}</span>
            <span>
              {a.members.length} {a.members.length === 1 ? "member" : "members"}
            </span>
            {(() => {
              // When something last happened in this market: joins, evidence, predictions.
              const last = (data?.activity || [])
                .filter((x) => x.arenaId === a.id)
                .reduce((m, x) => Math.max(m, Date.parse(x.created)), 0);
              const ago = clock - last;
              if (!last || ago > 48 * 3600_000)
                return (
                  <span>
                    {a.visibility === "public" ? "Public" : "Invite only"}
                  </span>
                );
              const label =
                ago < 3600_000
                  ? `${Math.max(1, Math.round(ago / 60_000))}m`
                  : `${Math.round(ago / 3600_000)}h`;
              return (
                <span className="market-card-active">Active {label} ago</span>
              );
            })()}
            <span className="market-card-time">
              <Clock size={12} aria-hidden="true" />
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
              amount: String(f.get("amount") || "1"),
            },
            mindshift
              ? "Updated view saved. Your first prediction stays on your record."
              : a.forecastVisibility === "open"
                ? "Your original prediction is now visible."
                : "Prediction saved. Your answer stays hidden until the reveal.",
          );
          if (result) setTab("Conviction");
        }}
      >
        <h3>
          {mindshift
            ? "Change your mind. Keep your history."
            : "Make your prediction."}
        </h3>
        <p>
          {mindshift
            ? "Tell your group what changed your mind. Your first prediction is still used for your original score."
            : a.forecastVisibility === "open"
              ? "Fund your prediction with USDC. Your answer and reasoning are visible when submitted."
              : "Fund your prediction with USDC. Your written reasoning stays hidden until the group reveal; blockchain transactions are public."}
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
        <p className="fine-print">
          Confidence is how likely you think your chosen answer is. For example,
          75% means about three chances out of four.
        </p>
        {!mindshift && (
          <label className="field">
            Amount in USDC
            <select name="amount" defaultValue="1">
              {[1, 5, 10, 25].map((value) => (
                <option key={value} value={value}>
                  {value} USDC
                </option>
              ))}
            </select>
            <small>
              Solana devnet · test USDC. Your wallet holds your funds. Winners
              claim their share of the settled pool; losing stakes are not
              returned. Network fees require devnet SOL.
            </small>
          </label>
        )}
        <label className="field">
          {mindshift ? "What changed your mind?" : "Why do you think so?"}
          <textarea
            name="reason"
            minLength={mindshift ? 20 : 10}
            maxLength={3000}
            placeholder="The evidence I’m watching is…"
            required
            rows={3}
          />
        </label>
        <button
          className="button full"
          disabled={
            busy ||
            (!mindshift &&
              (!me?.wallet || !a.vaultAddress || a.currency !== "USDC"))
          }
        >
          {busy ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <Wallet size={15} />
          )}{" "}
          {mindshift ? "Save updated view" : "Confirm USDC prediction"}
        </button>
        <small className="muted">
          {mindshift
            ? "Updates are timestamped and never overwrite the original."
            : !me?.wallet
              ? "Connect your devnet wallet to predict with USDC."
              : !a.vaultAddress
                ? "The creator needs to set up this USDC pool first."
                : "Review the amount and pool in your wallet. If saving fails after payment, submit again to retry the same transaction without paying again. Test USDC has no real value."}
        </small>
      </form>
    );
  }
  function detail(a: Arena) {
    const mine = data?.predictions.find(
      (p) => p.userId === me?.id && p.arenaId === a.id,
    );
    const joined = a.members.includes(me?.id || "");
    const predictionCount =
      data?.predictions.filter((p) => p.arenaId === a.id).length || 0;
    const root = a.parentArenaId ? networkRoot(a, data?.arenas || []) : null;
    const canReveal =
      predictionCount >= a.minimum &&
      (clock >= Date.parse(a.commitDeadline) ||
        (a.creatorId === me?.id && predictionCount >= a.members.length));
    return (
      <>
        <div className="breadcrumbs">
          <button onClick={() => go("/")}>Discover</button>
          <ChevronRight size={12} />
          {root ? (
            <button onClick={() => go(`/arena/${root.id}`)}>
              {root.title}
            </button>
          ) : (
            <span>{a.group}</span>
          )}
        </div>
        <div className="detail-heading">
          <div className="detail-kicker">
            {root && (
              <Badge>
                {
                  {
                    event: "Outcome",
                    action: "Response",
                    consequence: "Consequence",
                    correlation: "Combination",
                  }[a.marketDimension || "event"]
                }
              </Badge>
            )}
            <Badge>{a.category}</Badge>
            <Badge tone={`state ${marketState(a, clock).tone}`}>
              {stageLabel(a, clock)}
            </Badge>
            {a.visibility === "public" && a.currency === "USDC" && (
              <Badge>Public market</Badge>
            )}
            {a.sample && <Badge>Illustrative market</Badge>}
            {a.source === "polymarket" && <Badge>Imported reference</Badge>}
          </div>
          <h1>{a.title}</h1>
          <p>{a.description}</p>
          <div className="room-meta">
            <Avatar name={a.group} />
            <strong>{a.group}</strong>
            <span>·</span>
            <button className="resolver-link" onClick={() => setTab("Rules")}>
              Resolved by {memberName(a.creatorId)}, with evidence
            </button>
            <span>·</span>
            <Users size={14} />
            <span>
              {a.members.length} {a.members.length === 1 ? "member" : "members"}
            </span>
            <span>·</span>
            <Clock size={14} />
            <span>
              {clock >= Date.parse(a.deadline)
                ? "Event deadline passed"
                : `${time(a.deadline)} remaining`}
            </span>
          </div>
        </div>
        <div className="detail-toolbar">
          <div className="tab-bar">
            {/* The core loop stays in view; secondary tools wait behind "More". */}
            {[
              "Conviction",
              "Network",
              "Evidence",
              "Results",
              "Rules",
              ...(moreTabs ||
              ["Path", "Oracle", "Research", "Sophia"].includes(tab)
                ? ["Path", "Oracle", "Research", "Sophia"]
                : []),
            ].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t === "Conviction" ? "Market" : t}
                {t === "Path" && <span>{a.path.length}</span>}
              </button>
            ))}
            {!["Path", "Oracle", "Research", "Sophia"].includes(tab) && (
              <button
                className="tab-more"
                aria-expanded={moreTabs}
                onClick={() => setMoreTabs((v) => !v)}
              >
                {moreTabs ? "Fewer" : "More"}
              </button>
            )}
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
            {me?.id === a.creatorId &&
              a.currency === "USDC" &&
              a.visibility === "private" && (
                <button
                  className="button small"
                  disabled={busy}
                  onClick={() =>
                    perform(
                      "publish",
                      { arenaId: a.id },
                      "Market published. Anyone can now find and open it in Discover.",
                    )
                  }
                >
                  <Globe size={14} />
                  Publish publicly
                </button>
              )}
          </div>
        </div>
        <div
          className={`detail-layout ${tab === "Network" ? "network-layout" : ""}`}
        >
          <div className="detail-main">
            {tab === "Network" && (
              <MarketNetwork
                arena={a}
                relationships={data!.marketRelationships}
                act={perform}
                arenas={data!.arenas}
                userId={me?.id}
                wallet={me?.wallet}
                open={(id) => go(`/arena/${id}`)}
                create={(root, dimension) => {
                  setConsequenceParent(root);
                  setNetworkDimension(dimension);
                  setModal("create");
                }}
              />
            )}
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
                {!a.sample && (joined || a.visibility === "public") && me && (
                  <ChainArena
                    arena={a}
                    user={me}
                    walletConnected={!!walletName}
                    connectWallet={connectWallet}
                    refresh={load}
                    notify={setToast}
                    fail={setError}
                  />
                )}
                <section className="panel conviction-panel">
                  <div className="section-heading">
                    <div>
                      <h2>Your group and the market.</h2>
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
                          : a.forecastVisibility === "open"
                            ? "Open forecasts · snapshot pending"
                            : "Predictions are sealed"}
                      </Badge>
                    </div>
                    <span className="versus">vs.</span>
                    <div>
                      <span className="muted">
                        {a.source === "polymarket"
                          ? "Polymarket reference"
                          : "Market prediction"}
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
                    <span>
                      {a.snapshot && a.crowd !== undefined
                        ? `Your group is ${Math.abs(Math.round(a.snapshot.share - a.crowd))} percentage points ${a.snapshot.share >= a.crowd ? "more" : "less"} convinced than the crowd.`
                        : a.forecastVisibility === "open"
                          ? "Original forecasts are visible as they are submitted. The group comparison is recorded when forecasting closes."
                          : "Your group’s answers stay hidden until predictions are revealed."}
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
                    <h2>Who’s in this market</h2>
                    <span className="muted">
                      {a.members.length}{" "}
                      {a.members.length === 1 ? "member" : "members"}
                    </span>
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
                              ? "Market creator"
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
                      <h2>How your view has changed</h2>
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
                        <small>{formatDateTime(mine.created)}</small>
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
                          <small>{formatDateTime(u.created)}</small>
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
                    setNetworkDimension("consequence");
                    setModal("create");
                  }}
                  open={(id) => go(`/arena/${id}`)}
                />
                <section className="panel path-panel">
                  <div className="section-heading">
                    <div>
                      <h2>There’s more than one path.</h2>
                      <p className="muted">
                        Challenge the links, not just the final outcome.
                      </p>
                    </div>
                    <GitBranch size={26} />
                  </div>
                  <div className="path-root">
                    <span className="eyebrow">Starting thesis</span>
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
                        <option value="">Original question</option>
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
                    <button
                      className="button secondary"
                      disabled={busy || !!a.sample || !joined}
                    >
                      <Plus size={15} />
                      Add branch
                    </button>
                    {(a.sample || !joined) && (
                      <p className="fine-print">
                        {a.sample
                          ? "This is a read-only example. Create your own market to add scenarios."
                          : "Join this market to add a scenario."}
                      </p>
                    )}
                  </form>
                </section>
              </>
            )}
            {tab === "Evidence" && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Evidence and discussion</h2>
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
                  <h3>Add evidence</h3>
                  <div className="form-grid">
                    <input
                      name="title"
                      placeholder="Give your evidence a title"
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
                  <button
                    className="button"
                    disabled={busy || !!a.sample || !joined}
                  >
                    Publish evidence
                  </button>
                  {(a.sample || !joined) && (
                    <p className="fine-print">
                      {a.sample
                        ? "This is a read-only example. Create your own market to share evidence."
                        : "Join this market to share evidence."}
                    </p>
                  )}
                </form>
              </>
            )}
            {tab === "Sophia" && (
              <section className="panel sophia-panel">
                <div className="eyebrow">Price reaction</div>
                <h2>Predict the price move after the event.</h2>
                <p>
                  Predicting the event and understanding the reaction are
                  different skills. This round measures the second.
                </p>
                {a.sophia ? (
                  <>
                    {!a.sample && me && joined && (
                      <ChainArena
                        arena={a}
                        user={me}
                        walletConnected={!!walletName}
                        connectWallet={connectWallet}
                        layer="sophia"
                        refresh={load}
                        notify={setToast}
                        fail={setError}
                      />
                    )}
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
                    {a.sophia.status === "PENDING" && a.currency !== "USDC" && (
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
                    {a.currency === "USDC" && (
                      <p className="fine-print">
                        Each reaction prediction commits test USDC to this
                        separate pool. Your wallet approval is required. The
                        Pyth measurement starts when funding closes.
                      </p>
                    )}
                    {a.currency === "USDC" && (
                      <label className="field">
                        Reaction prediction amount
                        <select
                          value={reactionAmount}
                          onChange={(e) => setReactionAmount(e.target.value)}
                          disabled={
                            busy ||
                            a.sophia.status !== "OPEN" ||
                            a.sophia.predictions.some(
                              (p) => p.userId === me?.id,
                            )
                          }
                        >
                          {[1, 5, 10, 25].map((n) => (
                            <option key={n} value={n}>
                              {n} USDC
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="sophia-choices">
                      {(["UP", "DOWN"] as const).map((side) => (
                        <button
                          key={side}
                          className={`direction ${side.toLowerCase()}`}
                          disabled={
                            busy ||
                            (a.currency === "USDC" &&
                              (!me?.wallet || !a.sophia?.vaultAddress)) ||
                            a.sophia?.status !== "OPEN" ||
                            a.sophia?.predictions.some(
                              (p) => p.userId === me?.id,
                            ) ||
                            Date.parse(a.sophia!.deadline) < Date.now()
                          }
                          onClick={() =>
                            perform(
                              "sophia",
                              { arenaId: a.id, side, amount: reactionAmount },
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
                        {formatDateTime(a.sophia.deadline)}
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
                <h2>Your results</h2>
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
                        <small>Group forecast score</small>
                        <strong>
                          {a.snapshot
                            ? brier(
                                a.snapshot.share / 100,
                                a.resolution.side === "YES",
                              ).toFixed(4)
                            : "—"}
                        </strong>
                        <span>
                          {a.currency === "USDC"
                            ? "Group’s original prediction, weighted by committed USDC"
                            : "Historical group prediction"}
                        </span>
                      </div>
                      <div>
                        <small>Market forecast score</small>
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
                      A lower forecast score is better: 0 is perfect, and 1 is
                      the largest possible error. Prediction accuracy and
                      trading profitability are separate measurements.
                    </p>
                  </>
                ) : (
                  <Empty title="Reality gets the final word.">
                    This market has not resolved. Your prediction history and
                    scores will appear here once its outcome is verified.
                  </Empty>
                )}
              </section>
            )}
            {tab === "Rules" && (
              <section className="panel rules-panel">
                <h2>Market rules</h2>
                {me?.id === a.creatorId && !a.sample && (
                  <>
                    <ArenaInvitation
                      arena={a}
                      busy={busy}
                      act={perform}
                      origin={data!.publicOrigin || location.origin}
                    />
                    <ArenaAnnouncements arena={a} act={perform} />
                  </>
                )}
                {[
                  ["YES condition", a.yesCondition],
                  ["NO condition", a.noCondition],
                  ["Resolution source", a.resolutionSource],
                  ["Event deadline", formatDateTime(a.deadline)],
                  [
                    "Commitment deadline",
                    formatDateTime(a.commitDeadline),
                  ],
                  ["Minimum predictions", String(a.minimum)],
                  [
                    "Participation",
                    a.currency === "USDC"
                      ? "USDC commitments on Solana devnet. Wallet-signed payouts and refunds."
                      : "Historical records. Closed to new stakes.",
                  ],
                  [
                    "Sophia settlement",
                    `${a.asset}/USD · Pyth · ${a.window / 60} minutes. First valid update at or after each timestamp, within 60 seconds. Equal prices void the round; stale or missing data remains pending.`,
                  ],
                  [
                    "Resolution authority",
                    `${memberName(a.creatorId)}, the creator, is the published resolver on PREDICT; there is no on-chain oracle. Safeguards: resolving requires an HTTPS evidence link and a reason; the on-chain outcome must match before Sophia records it; a combination resolves only when every linked market has a verified outcome; members can challenge the record within 24 hours. If nobody resolves the market within the grace period after its deadline, anyone can void the pool and every committer can reclaim their USDC. Sophia's keeper does this automatically. A review cannot reverse a final on-chain payout.`,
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
                            Void the market’s accuracy record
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
                          {r.decision} · {formatDateTime(r.at)}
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
                        "Resolution disputed. Accuracy scoring is paused; on-chain claims follow the pool rules.",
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
                {!a.sample &&
                  !a.resolution &&
                  joined &&
                  me?.id === a.creatorId && (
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
                            "Event resolved. Set up the separate USDC reaction pool in the Sophia tab.",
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
                            "Market voided. USDC claims follow the on-chain pool rules.",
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
                <div className="eyebrow">Learning example</div>
                <h2>See how conviction unfolds.</h2>
                <p>
                  This is a read-only example. Remix the question below to
                  invite your own circle and start a fresh record.
                </p>
              </section>
            ) : !joined ? (
              <section className="panel join-panel">
                <div className="eyebrow accent">
                  {a.visibility === "public"
                    ? "Open to everyone"
                    : "Invite only"}
                </div>
                <h2>
                  {a.visibility === "public"
                    ? "Take a position."
                    : "Have a different take?"}
                </h2>
                <p>
                  {a.visibility === "public"
                    ? "Join this public market to record your forecast. Connect a devnet wallet to trade with USDC when trading opens."
                    : "Join the market, bring your reasoning, and put your forecasting skills to the test."}
                </p>
                <button
                  className="button full"
                  disabled={busy}
                  onClick={() =>
                    perform("join", { arenaId: a.id }, "You joined the market")
                  }
                >
                  {a.visibility === "public"
                    ? "Join this market"
                    : "Join this market"}
                </button>
              </section>
            ) : a.stage === "COMMITMENT_OPEN" &&
              clock < Date.parse(a.commitDeadline) &&
              !mine ? (
              predictionForm(a)
            ) : (
              <section className="panel">
                <div className="eyebrow">Your position</div>
                <h3>
                  {mine
                    ? mine.revealed
                      ? `${mine.revealed.side} · ${mine.revealed.confidence}% confidence`
                      : "Your prediction is saved."
                    : "You’re part of this circle."}
                </h3>
                <p className="muted">
                  {mine
                    ? "Your first answer is saved. You can add evidence or update your view after the reveal."
                    : "Explore the Path and share your evidence while this event unfolds."}
                </p>
                {mine && (
                  <>
                    <div className="data-row">
                      <span>Committed</span>
                      <strong>
                        {mine.funding
                          ? formatUsdc(mine.funding.amountAtomic)
                          : "Historical record"}
                      </strong>
                    </div>
                    <div className="proof">
                      <ShieldCheck size={16} />
                      <span>
                        Prediction verification code<code>{mine.hash}</code>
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
                  <>
                    <p className="fine-print">
                      {predictionCount} of {a.members.length} members have
                      submitted.{" "}
                      {predictionCount < a.minimum
                        ? `At least ${a.minimum} predictions are needed to reveal.`
                        : canReveal
                          ? "The predictions are ready to reveal."
                          : "The creator can reveal once everyone submits, or any member can reveal after predictions close."}
                    </p>
                    <button
                      className="button secondary full"
                      disabled={busy || !canReveal}
                      onClick={() =>
                        perform(
                          "reveal",
                          { arenaId: a.id },
                          "Predictions revealed",
                        )
                      }
                    >
                      Reveal predictions
                    </button>
                  </>
                )}
              </section>
            )}
            <section className="panel compact-panel">
              <h3>How this market works</h3>
              <div className="journey">
                {[
                  ["Group prediction", "Independent answers. Shared reveal."],
                  ["Crowd challenge", "Compare your circle with the market."],
                  ["Path", "Explore how the future unfolds."],
                  ["Sophia", "Predict what happens next."],
                ].map(([title, desc], i) => (
                  <div
                    key={title}
                    className={
                      [
                        !!a.snapshot,
                        !!a.snapshot && a.crowd !== undefined,
                        a.path.length > 0,
                        !!a.sophia?.result,
                      ][i]
                        ? "complete"
                        : ""
                    }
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
                Keep this question and create a new market for your group. Start a
                fresh prediction.
              </p>
              <button
                className="button secondary full"
                disabled={busy}
                onClick={async () => {
                  const result = await perform(
                    "fork",
                    { arenaId: a.id },
                    "Private market created",
                  );
                  if (result) go(`/arena/${result.id}`);
                }}
              >
                <GitBranch size={15} />
                Remix market
              </button>
            </section>
            <section className="panel protocol-panel">
              <div>
                <Mark size={22} />
                <span>Built for Solana</span>
              </div>
              <p>
                USDC predictions and trading use your devnet wallet and actual
                verified protocol state.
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
        <a className="workspace-switch" href="/traction">
          <span className="workspace-avatar">S</span>
          <div>
            <strong>Solana devnet</strong>
            <small>Test USDC. See traction</small>
          </div>
          <ChevronRight size={14} />
        </a>
        <span className="nav-label">Workspace</span>
        <nav aria-label="Main navigation">
          {nav
            .filter(
              (n) => !["/paths", "/sophia", "/leaderboard"].includes(n.path),
            )
            .map(({ label, path: p, icon: Icon }) => (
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
        <details
          className="nav-disclosure"
          open={["/paths", "/sophia", "/leaderboard"].includes(path)}
        >
          <summary>
            Research & track record <ChevronDown size={14} />
          </summary>
          <nav aria-label="Research navigation">
            {nav
              .filter((n) =>
                ["/paths", "/sophia", "/leaderboard"].includes(n.path),
              )
              .map(({ label, path: p, icon: Icon }) => (
                <button
                  key={p}
                  className={path === p ? "active" : ""}
                  aria-current={path === p ? "page" : undefined}
                  onClick={() => go(p)}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
          </nav>
        </details>
        {/* Group tools are secondary to the core loop, so they start folded away. */}
        <details
          className="nav-disclosure"
          open={["/groups", "/leagues", "/battles", "/radar"].includes(path)}
        >
          <summary>
            Groups and competitions <ChevronDown size={14} />
          </summary>
          <span className="nav-label">
            Your groups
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
        </details>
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
              <strong>{me?.name || "Create your profile"}</strong>
              <small>{me ? "USDC · Solana devnet" : "Join the group"}</small>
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
                ? "Market"
                : nav.find((n) => n.path === path)?.label ||
                  {
                    "/groups": "Your group",
                    "/battles": "Group battles",
                    "/radar": "Event radar",
                    "/profile": "Prediction DNA",
                    "/integrations": "Connections",
                  }[path] ||
                  "Discover"}
            </span>
            <span className="topbar-divider" />
            <span className="topbar-motto">
              One event. Multiple connected markets.
            </span>
          </div>
          <div className="topbar-right">
            <span className={`sync-status sync-${connection}`} role="status">
              <i />
              {connection === "live"
                ? "Live updates on"
                : connection === "connecting"
                  ? "Connecting to live updates"
                  : "Live updates paused, reconnecting"}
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
                  Illustrative markets and profiles are included for learning.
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
          ) : inviteCode ? (
            <InvitationLanding
              code={inviteCode}
              userId={me?.id}
              signUp={() => open("onboard")}
              joined={joinedInvitation}
              home={() => go("/")}
            />
          ) : (
            <>
              {path === "/" && (
                <>
                  {examples && (
                    <div className="discover-heading example-discover-heading">
                      <div>
                        <div className="eyebrow">Guided example</div>
                        <h1>Explore a connected event network.</h1>
                        <p>
                          Follow the event, the response, the consequences and
                          the outcomes that can happen together.
                        </p>
                      </div>
                    </div>
                  )}
                  {!examples && (
                    <WorkspaceStart
                      state={data}
                      user={me || null}
                      create={() => open("create")}
                      importMarket={() => open("import")}
                      explore={() => switchExamples(true)}
                      open={(id) => go(`/arena/${id}`)}
                      networks={() => go("/networks")}
                      hasNetwork={!!featuredNetwork(data.arenas)}
                    />
                  )}
                  {featuredNetwork(data.arenas) ? (
                    <NetworkHero
                      arenas={data.arenas}
                      userId={me?.id}
                      open={(id) => go(`/arena/${id}`)}
                      openNetworks={() => go("/networks")}
                      add={(parent, dimension) => {
                        setConsequenceParent(parent);
                        setNetworkDimension(dimension);
                        setModal("create");
                      }}
                    />
                  ) : (
                    <DiscoverFeature
                      arena={
                        data.arenas.find(
                          (a) =>
                            a.snapshot &&
                            a.crowd !== undefined &&
                            !a.resolution,
                        ) || data.arenas[0]
                      }
                      open={(id) => go(`/arena/${id}`)}
                      guide={() => go("/integrations")}
                    />
                  )}
                  <div className="feed-layout" id="arena-feed">
                    <section className="arena-feed">
                      <div className="section-heading feed-title">
                        <h2>
                          All markets
                          <span className="count">{filtered.length}</span>
                        </h2>
                        <div className="feed-actions">
                          <button
                            className="text-link"
                            onClick={() => open("import")}
                          >
                            Import a market
                          </button>
                          <button
                            className="text-link"
                            onClick={() => {
                              setCategory("All markets");
                              setFilter("All markets");
                              setSearch("");
                            }}
                          >
                            View all <ChevronRight size={13} />
                          </button>
                        </div>
                      </div>
                      <div className="category-tabs">
                        {categories.map((c) => (
                          <button
                            key={c}
                            onClick={() => setCategory(c)}
                            className={category === c ? "active" : ""}
                            aria-pressed={category === c}
                          >
                            {c === "All markets" && <Compass size={14} />} {c}
                          </button>
                        ))}
                      </div>
                      <div className="feed-controls">
                        <div className="feed-filter">
                          <button
                            className={filter === "All markets" ? "active" : ""}
                            onClick={() => setFilter("All markets")}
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
                            aria-label="Search markets"
                            placeholder="Search markets"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="arena-grid">
                        {filtered
                          .filter(
                            (a) =>
                              a.sample ||
                              a.members.includes(me?.id || "") ||
                              (a.visibility === "public" &&
                                // Not promoted until a pool can exist: PREDICT accepts
                                // commitments for at most 7 days.
                                !(
                                  a.currency === "USDC" &&
                                  !a.vaultAddress &&
                                  Date.parse(a.commitDeadline) - clock >
                                    7 * 24 * 3600 * 1000
                                )),
                          )
                          .map(card)}
                      </div>
                      {!filtered.length && (
                        <Empty
                          title={
                            search ||
                            category !== "All markets" ||
                            filter !== "All markets"
                              ? "No markets match these filters."
                              : "Your next event starts here."
                          }
                          action={
                            <div className="empty-actions">
                              {button("Create an event network", () =>
                                open("create"),
                              )}
                              <button
                                className="button secondary"
                                onClick={() => switchExamples(true)}
                              >
                                Explore a guided example
                              </button>
                            </div>
                          }
                        >
                          {search ||
                          category !== "All markets" ||
                          filter !== "All markets"
                            ? "Try another category or clear your search."
                            : "No public markets are open yet. Create an event network, or explore a guided example to see how connected markets work."}
                        </Empty>
                      )}
                    </section>
                    <aside className="discover-aside">
                      <section className="sophia-teaser">
                        <h3>After the result, the price reaction.</h3>
                        <p>
                          Once an event resolves, its creator can open a short
                          round on how BTC, ETH or SOL moves next. It is funded
                          and scored separately.
                        </p>
                        <button onClick={() => go("/sophia")}>
                          See price-reaction rounds <ChevronRight size={14} />
                        </button>
                      </section>
                      <section className="aside-section">
                        <div className="section-heading">
                          <h3>Meet the groups</h3>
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
                          <h3>Recent activity</h3>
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
                    This market may be private or the link may have changed. Ask a
                    member for its invitation.
                  </Empty>
                ))}
              {path === "/my-arenas" && (
                <>
                  {pageHead(
                    "YOUR CONVICTION, IN MOTION",
                    "My markets",
                    "Every call you made. Every future you’re following.",
                    button("Create a market", () => open("create")),
                  )}
                  {me && (
                    <Positions
                      arenas={data.arenas}
                      predictions={data.predictions}
                      userId={me.id}
                      open={(id) => go(`/arena/${id}`)}
                      now={clock}
                    />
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
                      Create a profile to keep your predictions and markets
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
                          : "No markets in this view yet."
                      }
                      action={button("Discover markets", () => go("/"))}
                    >
                      Join a market or create a circle of your own.
                    </Empty>
                  )}
                </>
              )}
              {path === "/paths" && (
                <>
                  {pageHead(
                    "EXPLORE THE POSSIBLE",
                    "Explore possible outcomes",
                    "Explore what could happen, what needs to happen first, and where your group disagrees.",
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
                      title="Start with a question."
                      action={button("Create a question", () => open("create"))}
                    >
                      Create or join an arena, then map the catalysts and
                      alternative outcomes in its Path tab.
                    </Empty>
                  )}
                </>
              )}
              {path === "/networks" && (
                <>
                  {pageHead(
                    "CONNECTED TRADING OPPORTUNITIES",
                    "One event. Multiple markets.",
                    "Trade what happens, who responds, what changes, and which outcomes happen together.",
                    <button className="button" onClick={() => open("create")}>
                      Create an event network <Plus size={15} />
                    </button>,
                  )}
                  {data?.arenas
                    .filter((a) => !a.parentArenaId && !a.sample)
                    .map((root) => ({
                      root,
                      size: networkMembers(root, data.arenas).length,
                    }))
                    .sort((x, y) => y.size - x.size)
                    .map(({ root }) => (
                      <MarketNetwork
                        key={root.id}
                        relationships={data.marketRelationships}
                        act={perform}
                        arena={root}
                        arenas={data.arenas}
                        userId={me?.id}
                        wallet={me?.wallet}
                        open={(id) => go(`/arena/${id}`)}
                        create={(parent, dimension) => {
                          setConsequenceParent(parent);
                          setNetworkDimension(dimension);
                          setModal("create");
                        }}
                      />
                    ))}
                  {!data?.arenas.some((a) => !a.parentArenaId && !a.sample) && (
                    <section className="panel network-example">
                      <span className="eyebrow accent">
                        Example network, not live markets
                      </span>
                      <h2>US announces new tariffs on China</h2>
                      <p>The event that creates the opportunity network.</p>
                      <div className="network-example-grid">
                        <div>
                          <h3>Event</h3>
                          <p>Will China retaliate?</p>
                          <p>Will tariffs take effect?</p>
                        </div>
                        <div>
                          <h3>Action</h3>
                          <p>Will China impose restrictions?</p>
                          <p>Will the Fed respond?</p>
                        </div>
                        <div>
                          <h3>Asset & consequence</h3>
                          <p>Will gold rise?</p>
                          <p>Will the yuan weaken?</p>
                        </div>
                        <div>
                          <h3>Correlation</h3>
                          <p>Will gold rise while the yuan falls?</p>
                          <p>Will both happen within a defined window?</p>
                        </div>
                      </div>
                      <p className="fine-print">
                        Start with an event and publish clear sources,
                        thresholds and dates for every branch. Each market
                        requires its own funded USDC pool before trading. This
                        example has no positions or fabricated liquidity.
                      </p>
                      <button
                        className="button secondary"
                        onClick={() => open("create")}
                      >
                        Start your event network <ArrowUpRight size={15} />
                      </button>
                    </section>
                  )}
                </>
              )}
              {path === "/sophia" && (
                <>
                  {pageHead(
                    "PREDICT BEYOND THE OUTCOME",
                    "What happens next?",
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
                      action={button("Find a market", () => go("/"))}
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
                    "YOUR TRACK RECORD",
                    "Forecasting leaderboard",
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
                  <details className="score-explainer">
                    <summary>How do the scores work?</summary>
                    <p>
                      Accuracy is the share of your resolved predictions you got
                      right. Forecast score also considers how confident you
                      were: a lower score is better, with 0 for a perfect
                      forecast and 1 for the largest possible error. This is
                      called a Brier score.
                    </p>
                    <p>
                      Event and Sophia results are counted separately. The
                      number of resolved predictions is always shown, and
                      committing more USDC does not improve your individual
                      ranking.
                    </p>
                  </details>
                  <div className="panel table-wrap">
                    <table className="leaderboard-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>{rank === "Groups" ? "Group" : "Forecaster"}</th>
                          <th>Event accuracy</th>
                          <th>Sophia accuracy</th>
                          <th>Forecast score</th>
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
                      Once a market resolves, eligible original forecasts appear
                      here with their scores and sample sizes.
                    </Empty>
                  )}
                </>
              )}
              {path === "/activity" && (
                <>
                  {pageHead(
                    "THE COLLECTIVE, UNFOLDING",
                    "Recent activity",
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
                              ?.title || "Your group"}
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
                      title="Your group’s story starts here."
                      action={button("Start a market", () => open("create"))}
                    >
                      Market creation, forecasts, evidence, and results appear
                      here as your group participates.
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
                    "Your groups",
                    "Create a group, invite friends, and track your predictions together.",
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
                              "Example group"
                            ) : g.members.includes(me?.id || "") ? (
                              <>
                                <Check size={15} />
                                Your group
                              </>
                            ) : (
                              "Join the group"
                            )}
                          </button>
                        </div>
                      </section>
                    ))}
                  </div>
                  {!data.groups.length && (
                    <Empty
                      title="Bring the people whose thinking you trust."
                      action={button("Create a group", () => open("group"))}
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
                    "Group challenges",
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
                    "Upcoming events",
                    "Find upcoming events and start a prediction with your group.",
                    button("Create a market", () => open("create")),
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
                    title="Your prediction history"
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
                            ["Currency", "USDC", "Wallet-held · Solana devnet"],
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
                                        {formatDateTime(p.created)}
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
                    "Connected services",
                    "Fund predictions with USDC, follow external markets, and verify every transaction.",
                  )}
                  <div className="integration-grid">
                    {[
                      {
                        name: "USDC prediction pools",
                        status: "Available",
                        desc: "Create markets, make predictions, discuss evidence and track results with your group.",
                      },
                      {
                        name: "PREDICT pm-AMM",
                        status: "Devnet · wallet required",
                        desc: "Trade YES and NO with test USDC on Solana. You review and sign each transaction in your wallet. Commitments, trading and claims all use USDC.",
                      },
                      {
                        name: "Polymarket",
                        status: "Public market import",
                        desc: "Bring a Polymarket question and its published rules into your group. Your group’s predictions stay separate from trading on Polymarket.",
                      },
                      {
                        name: "Pyth price observations",
                        status: services.pyth
                          ? "API key configured"
                          : "Server API key required",
                        desc: "Checks asset prices at the round’s published start and end times. Results wait if a valid price is unavailable.",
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
                      owner. The same backend serves web markets, Telegram Mini
                      Apps, and Discord Activities.
                    </p>
                    <div className="platform-grid">
                      <div>
                        <MessageSquare size={24} />
                        <h3>Telegram Mini App</h3>
                        <p>
                          Open a market inside Telegram, make predictions, and
                          share the same invitation with your group.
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
                          commands, and embedded market entry.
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
              {path === "/transactions" &&
                (me ? (
                  <TransactionCenter />
                ) : (
                  <section className="panel">
                    <h1>Your wallet activity</h1>
                    <p>Sign in to see and recover your USDC transactions.</p>
                    <button className="button" onClick={() => open("onboard")}>
                      Get started
                    </button>
                  </section>
                ))}
            </>
          )}
        </div>
        <footer className="page-footer">
          <span>© {new Date().getFullYear()} Sophia</span>
          <a href="/brand">
            One event. Multiple connected markets.{" "}
            <span className="brand-footer-link">
              Brand assets <ArrowUpRight size={11} />
            </span>
          </a>
          <button onClick={() => go("/integrations")}>
            USDC predictions · Built on Solana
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
            {modal === "invite" &&
              data?.arenas.find((a) => a.id === shareArenaId) && (
                <ArenaShare
                  arena={data.arenas.find((a) => a.id === shareArenaId)!}
                  origin={data.publicOrigin || location.origin}
                />
              )}
            {modal === "onboard" && (
              <>
                <Mark size={42} />
                <h2>Welcome to Sophia</h2>
                <p>
                  Choose a display name for your prediction record. Connect your
                  Solana devnet wallet to fund predictions with test USDC.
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
                      placeholder="What should we call you?"
                      minLength={2}
                      maxLength={40}
                      required
                    />
                  </label>
                  <button className="button full" disabled={busy}>
                    Get started
                  </button>
                </form>
                <p className="fine-print">
                  You can explore and create a question before connecting.
                  Making a funded prediction requires a wallet and test USDC.
                </p>
              </>
            )}
            {modal === "create" && (
              <CreateArena
                userId={me!.id}
                parent={consequenceParent}
                dimension={networkDimension}
                arenas={data?.arenas || []}
                busy={busy}
                onSubmit={async (v) => {
                  const result = await perform(
                    "create",
                    v,
                    "Your market is ready. Invite your group.",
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
                <h2>
                  Same question.
                  <br />
                  Your group’s prediction.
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
                    Group name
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
                      : "Import and create a private market"}
                  </button>
                </form>
                <p className="fine-print">
                  This creates a social prediction market, not a duplicate
                  Polymarket trading instrument.
                </p>
              </>
            )}
            {modal === "group" && (
              <>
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
                    Create group
                  </button>
                </form>
              </>
            )}
            {modal === "battle" && (
              <>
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
                    Your group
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
                      <option value="">Choose a group</option>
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
                <div className="eyebrow">Solana devnet</div>
                <h2>
                  Your wallet.
                  <br />
                  Your signature.
                </h2>
                <p>
                  Use a browser extension, or approve from the Phantom or
                  Solflare app on your phone. Signing a one-time message proves
                  you own the wallet; it does not move funds.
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
                      <span className="wallet-option-text">
                        {w.name}
                        <small>{w.detail}</small>
                      </span>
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
                        "Wallet disconnected. Your profile stays signed in.",
                      );
                    }}
                  >
                    Disconnect wallet
                  </button>
                )}
                <p className="fine-print">
                  USDC predictions require a connected wallet. Never share a
                  seed phrase or private key.
                </p>
              </>
            )}
            {modal === "settings" && (
              <>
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
        Devnet USDC has no real value. Claims are verified on-chain; the app
        does not maintain a spendable balance.
      </p>
    </div>
  );
}
