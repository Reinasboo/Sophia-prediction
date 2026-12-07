import { consumeUsdcFunding } from "./usdc-funding";
import { createRelationship, reviewRelationship } from "./relationships";
import {
  MARKET_DIMENSIONS,
  validateCorrelation,
  correlationOutcome,
} from "./market-network";
import { randomUUID, randomBytes } from "node:crypto";
import { z } from "zod";
import { enqueueAnnouncement } from "./announcements";
import { workspaceView, exampleGroup } from "./workspace-view";
import {
  recordMarketObservation,
  freezeCrowdBenchmark,
} from "./market-observations";
import { mutate, readState, seal, unseal, hash } from "./store";
import { predictScheduleError } from "./pool-lifecycle";
import {
  brier,
  stats,
  settlePrice,
  validateObservation,
  type Arena,
  type State,
  type Side,
  type Prediction,
  type Profile,
  type Observation,
} from "./domain";
const text = (min = 1, max = 500) => z.string().trim().min(min).max(max);
const safeUrl = z
  .string()
  .max(2000)
  .refine((v) => !v || /^https:\/\//.test(v), "Use an HTTPS source URL");
const side = z.enum(["YES", "NO"]);
const id = text(1, 100);
const date = z.string().datetime({ offset: true });
const now = () => new Date().toISOString();
const publicProfile = ({ points: _legacy, ...profile }: Profile): Profile =>
  profile;
export function addActivity(
  s: State,
  userId: string,
  type: string,
  message: string,
  arenaId?: string,
) {
  s.activity.unshift({
    id: randomUUID(),
    userId,
    type,
    text: message,
    arenaId,
    created: now(),
  });
  s.activity = s.activity.slice(0, 1000);
  enqueueAnnouncement(s, s.activity[0]);
}
function getArena(s: State, arenaId: string, userId: string) {
  const a = s.arenas.find((a) => a.id === arenaId);
  if (
    !a ||
    (a.visibility === "private" && !a.sample && !a.members.includes(userId))
  )
    throw Error("Market not found or invitation required");
  return a;
}
function reveal(s: State, a: Arena) {
  if (a.snapshot) return;
  if (
    s.transactionIntents?.some(
      (i) =>
        i.arenaId === a.id &&
        i.layer === "event" &&
        i.kind.startsWith("commit-") &&
        ["PREPARED", "SIGNED", "SUBMITTED", "CONFIRMED"].includes(i.status),
    )
  )
    throw Error(
      "Check pending USDC transactions in Transactions before revealing the originals",
    );
  const predictions = s.predictions.filter((p) => p.arenaId === a.id);
  if (predictions.length < a.minimum)
    throw Error(`At least ${a.minimum} predictions are required`);
  for (const p of predictions) {
    p.revealed = unseal<NonNullable<Prediction["revealed"]>>(p.sealed);
    if (hash(JSON.stringify(p.revealed)) !== p.hash)
      throw Error("Commitment integrity check failed");
  }
  const yes = predictions
    .filter((p) => p.revealed?.side === "YES")
    .reduce((v, p) => v + p.stake, 0);
  const no = predictions
    .filter((p) => p.revealed?.side === "NO")
    .reduce((v, p) => v + p.stake, 0);
  a.snapshot = {
    yes,
    no,
    share: (100 * yes) / (yes + no),
    participants: predictions.length,
    at: now(),
  };
  a.stage = "LIVE";
  addActivity(
    s,
    a.creatorId,
    "reveal",
    "revealed the original group conviction",
    a.id,
  );
}
export async function publicState(userId?: string, examples = false) {
  const s = workspaceView(await readState(), examples);
  const permitted = s.arenas.filter(
    (a) =>
      (a.visibility === "public" && a.currency === "USDC") ||
      a.sample ||
      a.members.includes(userId || ""),
  );
  const ids = new Set(permitted.map((a) => a.id));
  const {
    verifiedFunding: privateFunding,
    transactionIntents: privateTransactions,
    marketRelationships: privateRelationships,
    strategies: privateStrategies,
    catalysts: privateCatalysts,
    networkWatches: privateWatches,
    accountMerges: privateMerges,
    groupLinkRequests: privateLinks,
    platformGroups: privateDestinations,
    announcements: privateJobs,
    developerKeys: privateKeys,
    ...publicRecords
  } = s;
  return {
    ...publicRecords,
    marketRelationships: (s.marketRelationships || []).filter(
      (r) => ids.has(r.sourceId) && ids.has(r.targetId),
    ),
    arenas: permitted.map((a) => ({
      ...a,
      invite: a.members.includes(userId || "") || a.sample ? a.invite : "",
      evidence: a.evidence,
    })),
    profiles: s.profiles.filter((p) => !p.mergedInto).map(publicProfile),
    predictions: s.predictions
      .filter((p) => ids.has(p.arenaId))
      .map((p) => ({
        ...p,
        sealed: "",
        revealed: p.revealed || undefined,
        updates: p.revealed ? p.updates : [],
        mine: p.userId === userId,
      })),
    templates: s.templates.filter((t) => t.userId === userId),
    activity: s.activity.filter((e) => !e.arenaId || ids.has(e.arenaId)),
    oracleChallenges: (s.oracleChallenges || []).filter((c) =>
      ids.has(c.arenaId),
    ),
    researchReports: (s.researchReports || []).filter((r) =>
      ids.has(r.arenaId),
    ),
    me: s.profiles.find((p) => p.id === userId)
      ? publicProfile(s.profiles.find((p) => p.id === userId)!)
      : null,
    rankings: s.profiles
      .filter((p) => !p.mergedInto)
      .map((p) => ({ profile: publicProfile(p), ...stats(s, p.id) })),
  };
}
export const createSchema = z
  .object({
    title: text(12, 160),
    description: text(10, 3000),
    category: z.enum([
      "Crypto",
      "Sports",
      "Economics",
      "Technology",
      "Gaming",
      "Culture",
      "Politics",
      "Other",
    ]),
    group: text(2, 60),
    visibility: z.enum(["public", "private"]),
    forecastVisibility: z.enum(["open", "sealed"]).default("open"),
    deadline: date,
    commitDeadline: date,
    minimum: z.number().int().min(2).max(100),
    asset: z.enum(["BTC", "ETH", "SOL"]),
    window: z.number().int().min(600).max(86400),
    yesCondition: text(10, 2000),
    noCondition: text(10, 2000),
    resolutionSource: text(5, 2000),
    source: z.enum(["original", "private"]).default("original"),
    parentArenaId: id.optional(),
    observationStart: date.optional(),
    marketDimension: z.enum(MARKET_DIMENSIONS).default("event"),
    correlation: z
      .object({
        operator: z.enum(["ALL", "ANY"]),
        windowStart: date,
        windowEnd: date,
        legs: z
          .array(z.object({ arenaId: id, side }))
          .min(2)
          .max(4),
      })
      .optional(),
  })
  .refine((p) => p.yesCondition.toLowerCase() !== p.noCondition.toLowerCase(), {
    message: "YES and NO must have different, mutually exclusive conditions",
    path: ["noCondition"],
  });
export async function act(userId: string, action: string, input: unknown) {
  return await mutate((s) => {
    const user = s.profiles.find((p) => p.id === userId);
    if (!user) throw Error("Create a profile to continue");
    const data = (input || {}) as Record<string, unknown>;
    if (action === "relationship-create" || action === "relationship-review") {
      const relationship =
        action === "relationship-create"
          ? createRelationship(s, userId, data)
          : reviewRelationship(s, userId, data);
      addActivity(
        s,
        userId,
        "relationship",
        action === "relationship-create"
          ? "proposed an evidence-backed market relationship"
          : `reviewed a market relationship: ${relationship.status.toLowerCase()}`,
        relationship.rootId,
      );
      return relationship;
    }
    if (action === "profile") {
      const p = z
        .object({ name: text(2, 40), bio: z.string().trim().max(300) })
        .parse(data);
      Object.assign(user, p);
      return user;
    }
    if (action === "create") {
      const p = createSchema.parse(data);
      if (p.parentArenaId) {
        const parent = getArena(s, p.parentArenaId, userId);
        if (parent.sample || !parent.members.includes(userId))
          throw Error("Join the original market before creating a consequence");
        if (
          p.visibility !== parent.visibility &&
          parent.visibility === "private"
        )
          throw Error("A private market’s consequence must remain private");
      }
      if (
        Date.parse(p.commitDeadline) <= Date.now() ||
        Date.parse(p.deadline) <= Date.parse(p.commitDeadline)
      )
        throw Error(
          "Commitment deadline must be in the future and before resolution",
        );
      const schedule = predictScheduleError(p.commitDeadline, p.deadline);
      if (schedule) throw Error(schedule);
      const a: Arena = {
        ...p,
        observationStart:
          p.correlation?.windowStart || p.observationStart || now(),
        currency: "USDC",
        id: randomUUID(),
        creatorId: userId,
        invite: randomBytes(18).toString("hex"),
        stage: "COMMITMENT_OPEN",
        created: now(),
        members: [userId],
        image: `network-${p.marketDimension || "event"}`,
        evidence: [],
        path: [],
        transactions: [],
        disputes: [],
      };
      if (
        p.marketDimension === "correlation" &&
        (!p.parentArenaId || !p.correlation)
      )
        throw Error(
          "A correlation market needs a parent event and at least two linked outcome conditions",
        );
      if (p.marketDimension !== "correlation" && p.correlation)
        throw Error(
          "Combination conditions belong only to correlation markets",
        );
      validateCorrelation(a, [...s.arenas, a], userId);
      if (Date.parse(a.observationStart!) >= Date.parse(a.deadline))
        throw Error(
          "The observation window must start before the event deadline",
        );
      s.arenas.unshift(a);
      addActivity(s, userId, "arena", "opened a new market", a.id);
      return a;
    }
    if (action === "join-invite") {
      const code = text(5, 100).parse(data.code);
      const a = s.arenas.find((a) => a.invite === code);
      if (!a) throw Error("Invitation not found");
      if (a.sample)
        throw Error(
          "Example markets are read-only. Remix one to start your own market.",
        );
      if (!a.members.includes(userId)) {
        if (
          a.invitation &&
          (Date.parse(a.invitation.expires) <= Date.now() ||
            a.invitation.uses >= a.invitation.maxUses)
        )
          throw Error(
            "This invitation has expired or reached its use limit. Ask the creator for a new link.",
          );
        a.members.push(userId);
        if (a.invitation) a.invitation.uses++;
        addActivity(s, userId, "join", "joined the room", a.id);
      }
      return a;
    }
    if (action === "group-create") {
      const p = z
        .object({ name: text(2, 60), description: text(3, 500) })
        .parse(data);
      const g = {
        ...p,
        ownerId: userId,
        id: randomUUID(),
        members: [userId],
        invite: randomBytes(12).toString("hex"),
      };
      s.groups.unshift(g);
      addActivity(s, userId, "group", `created ${g.name}`);
      return g;
    }
    if (action === "group-join") {
      const g = s.groups.find((g) => g.id === id.parse(data.id));
      if (!g) throw Error("Group not found");
      if (exampleGroup(s, g))
        throw Error(
          "Example collectives are read-only. Create a group for your own circle.",
        );
      if (!g.members.includes(userId)) g.members.push(userId);
      return g;
    }
    if (action === "battle") {
      const p = z.object({ groupA: id, groupB: id, arenaId: id }).parse(data);
      if (p.groupA === p.groupB) throw Error("Choose two different groups");
      if (!s.groups.find((g) => g.id === p.groupA)?.members.includes(userId))
        throw Error("Join your group first");
      if (!s.groups.some((g) => g.id === p.groupB))
        throw Error("Opponent group not found");
      const battleArena = getArena(s, p.arenaId, userId);
      if (battleArena.sample)
        throw Error("Choose a real market for a group battle");
      if (
        battleArena.resolution ||
        battleArena.snapshot ||
        Date.now() >= Date.parse(battleArena.commitDeadline)
      )
        throw Error(
          "Start a battle before the original convictions reveal or close",
        );
      if (
        s.battles.some(
          (b) =>
            b.groupA === p.groupA &&
            b.groupB === p.groupB &&
            b.arenaId === p.arenaId,
        )
      )
        throw Error("This challenge already exists");
      const battle = {
        ...p,
        id: randomUUID(),
        status: "OPEN" as const,
        createdBy: userId,
        membersA: [...s.groups.find((g) => g.id === p.groupA)!.members],
        membersB: [...s.groups.find((g) => g.id === p.groupB)!.members],
      };
      s.battles.push(battle);
      addActivity(s, userId, "battle", "challenged another group", p.arenaId);
      return battle;
    }
    if (action === "league-create") {
      const p = z
        .object({
          name: text(3, 80),
          groupId: id,
          arenaIds: z.array(id).min(1).max(30),
          starts: date,
          ends: date,
          cadence: z.enum(["weekly", "monthly", "one-off"]),
        })
        .parse(data);
      const group = s.groups.find((g) => g.id === p.groupId);
      if (!group?.members.includes(userId))
        throw Error("Join this collective before creating its season");
      if (Date.parse(p.ends) <= Math.max(Date.now(), Date.parse(p.starts)))
        throw Error("The season must end in the future and after its start");
      for (const arenaId of p.arenaIds)
        if (getArena(s, arenaId, userId).sample)
          throw Error("Choose real markets for a season");
      const league = {
        ...p,
        arenaIds: [...new Set(p.arenaIds)],
        id: randomUUID(),
        creatorId: userId,
        memberIds: [...group.members],
      };
      s.leagues.unshift(league);
      addActivity(s, userId, "league", `started ${p.name}`);
      return league;
    }
    if (action === "battle-accept") {
      const b = s.battles.find((b) => b.id === id.parse(data.id));
      if (
        !b ||
        !s.groups.find((g) => g.id === b.groupB)?.members.includes(userId)
      )
        throw Error("Only the challenged group can accept");
      if (b.status !== "OPEN")
        throw Error("This challenge was already accepted");
      b.status = "ACCEPTED";
      b.membersB = [...s.groups.find((g) => g.id === b.groupB)!.members];
      const arena = s.arenas.find((a) => a.id === b.arenaId)!;
      for (const member of b.membersB)
        if (!arena.members.includes(member)) arena.members.push(member);
      return b;
    }
    const arenaId = id.parse(data.arenaId);
    const a = getArena(s, arenaId, userId);
    if (a.sample && !["template", "template-remove", "fork"].includes(action))
      throw Error(
        "Example markets are read-only. Remix one to start your own market.",
      );
    if (action === "publish") {
      if (a.creatorId !== userId)
        throw Error("Only this market’s creator can publish it");
      if (a.currency !== "USDC")
        throw Error("Only USDC markets can be published on Discover");
      if (a.visibility === "public") return a;
      if (a.parentArenaId &&
        s.arenas.find((market) => market.id === a.parentArenaId)?.visibility !== "public")
        throw Error("Publish the parent event before publishing this connected market");
      if (a.correlation?.legs.some((leg) =>
        s.arenas.find((market) => market.id === leg.arenaId)?.visibility !== "public"))
        throw Error("Publish the source markets before publishing this combination");
      a.visibility = "public";
      addActivity(s, userId, "publish", "published a public USDC market", a.id);
      return a;
    }
    if (action === "join") {
      if (!a.members.includes(userId)) {
        a.members.push(userId);
        addActivity(s, userId, "join", "joined the room", a.id);
      }
      return a;
    }
    if (action === "invitation-rotate") {
      if (a.creatorId !== userId)
        throw Error("Only the market creator can manage invitations");
      const p = z
        .object({
          hours: z.number().int().min(1).max(720),
          maxUses: z.number().int().min(1).max(1000),
        })
        .parse(data);
      a.invite = randomBytes(18).toString("hex");
      a.invitation = {
        expires: new Date(Date.now() + p.hours * 3600000).toISOString(),
        maxUses: p.maxUses,
        uses: 0,
      };
      addActivity(
        s,
        userId,
        "invitation",
        "replaced the arena invitation link",
        a.id,
      );
      return { invite: a.invite, invitation: a.invitation };
    }
    if (action === "template-remove") {
      s.templates = s.templates.filter(
        (t) => !(t.userId === userId && t.arena.id === a.id),
      );
      return { saved: false };
    }
    if (action === "template") {
      if (!s.templates.some((t) => t.userId === userId && t.arena.id === a.id))
        s.templates.push({ userId, arena: a });
      return { saved: true };
    }
    if (!a.members.includes(userId) && !(a.sample && action === "fork"))
      throw Error("Join this market first");
    if (action === "arena-announcements") {
      if (a.sample || a.creatorId !== userId)
        throw Error("Only this market’s creator can change its sharing settings");
      const groupId = z.string().max(100).parse(data.groupId);
      if (groupId) {
        const group = s.groups.find(
          (g) => g.id === groupId && g.members.includes(userId),
        );
        if (!group || !s.platformGroups?.some((c) => c.groupId === groupId))
          throw Error(
            "Choose one of your groups with an approved chat connection",
          );
      }
      const connectionIds = (s.platformGroups || [])
        .filter((c) => c.groupId === groupId)
        .map((c) => c.id)
        .sort();
      if (
        a.announcementGroupId === (groupId || undefined) &&
        JSON.stringify(a.announcementConnectionIds || []) ===
          JSON.stringify(connectionIds)
      )
        return true;
      a.announcementGroupId = groupId || undefined;
      a.announcementConnectionIds = connectionIds;
      for (const job of s.announcements || [])
        if (
          job.arenaId === a.id &&
          job.status === "PENDING" &&
          (!groupId ||
            job.groupId !== groupId ||
            !connectionIds.includes(job.connectionId))
        ) {
          job.status = "FAILED";
          job.error = "Room sharing was disabled or destination changed";
          job.updated = Date.now();
        }
      if (groupId)
        addActivity(
          s,
          userId,
          "announce-enabled",
          "opened this room for the connected group; use its invite to participate",
          a.id,
        );
      return true;
    }
    if (action === "oracle-create") {
      const p = z
        .object({
          target: z.enum(["group", "crowd", "member"]),
          targetUserId: id.optional(),
          probability: z.number().int().min(1).max(99),
          reason: text(20, 3000),
          evidenceUrl: safeUrl,
        })
        .parse(data);
      if (p.target !== "member") p.targetUserId = undefined;
      if (
        a.referenceClosed ||
        a.resolution ||
        a.stage === "DISPUTED" ||
        a.stage === "VOIDED" ||
        Date.now() >= Date.parse(a.deadline)
      )
        throw Error("Challenge a benchmark before the event resolves");
      let benchmark: number | undefined,
        benchmarkName = "",
        benchmarkAt = "";
      if (p.target === "group") {
        benchmark = a.snapshot ? a.snapshot.share / 100 : undefined;
        benchmarkName = "Original group conviction";
        benchmarkAt = a.snapshot?.at || "";
      }
      if (p.target === "crowd") {
        benchmark = a.crowd === undefined ? undefined : a.crowd / 100;
        benchmarkName =
          a.source === "polymarket"
            ? "Polymarket reference"
            : a.marketAddress
              ? "PREDICT market-implied price"
              : "Illustrative crowd reference";
        benchmarkAt = a.crowdAt || "";
      }
      if (p.target === "member") {
        if (p.targetUserId === userId)
          throw Error("Choose another forecaster’s original conviction");
        const original = s.predictions.find(
          (v) => v.arenaId === a.id && v.userId === p.targetUserId,
        );
        if (original?.revealed) {
          benchmark =
            original.revealed.side === "YES"
              ? original.revealed.confidence / 100
              : 1 - original.revealed.confidence / 100;
          benchmarkName = `${s.profiles.find((v) => v.id === p.targetUserId)?.name || "Member"}’s original forecast`;
          benchmarkAt = original.created;
        }
      }
      if (
        p.target === "crowd" &&
        !a.sample &&
        (!Number.isFinite(Date.parse(benchmarkAt)) ||
          Date.now() - Date.parse(benchmarkAt) > 60000 ||
          Date.parse(benchmarkAt) > Date.now() + 1000)
      )
        throw Error("Refresh the market reference before challenging it");
      if (benchmark === undefined)
        throw Error("That benchmark has not been revealed or verified");
      s.oracleChallenges ??= [];
      if (
        s.oracleChallenges.some(
          (c) =>
            c.userId === userId &&
            c.arenaId === a.id &&
            c.target === p.target &&
            c.targetUserId === p.targetUserId,
        )
      )
        throw Error(
          "Your original challenge against this benchmark is already recorded",
        );
      const challenge = {
        ...p,
        probability: p.probability / 100,
        benchmark,
        benchmarkName,
        benchmarkAt,
        id: randomUUID(),
        userId,
        arenaId: a.id,
        created: now(),
      };
      s.oracleChallenges.unshift(challenge);
      addActivity(
        s,
        userId,
        "oracle",
        "challenged a conviction benchmark with evidence",
        a.id,
      );
      return challenge;
    }
    if (action === "predict") {
      const p = z
        .object({
          side,
          confidence: z.number().int().min(50).max(99),
          reason: text(10, 3000),
          amount: z.union([z.string(), z.number()]),
          signature: z.string().min(64).max(100),
        })
        .parse(data);
      const existing = s.predictions.find(
        (v) => v.arenaId === a.id && v.userId === userId,
      );
      if (existing?.funding?.signature === p.signature)
        return { hash: existing.hash, id: existing.id };
      const timelyReceipt = s.verifiedFunding?.some(
        (r) =>
          r.signature === p.signature &&
          r.userId === userId &&
          r.arenaId === a.id &&
          r.layer === "event" &&
          r.blockTime * 1000 < Date.parse(a.commitDeadline),
      );
      if (
        a.stage !== "COMMITMENT_OPEN" ||
        (Date.now() >= Date.parse(a.commitDeadline) && !timelyReceipt)
      )
        throw Error("This conviction window is closed");
      if (s.predictions.some((p) => p.arenaId === a.id && p.userId === userId))
        throw Error("Your original prediction is already sealed");
      if (a.currency !== "USDC" || !a.vaultAddress)
        throw Error("This USDC pool is not ready for predictions");
      const funding = consumeUsdcFunding(
        s,
        userId,
        a.id,
        "event",
        p.side,
        p.signature,
        p.amount,
      );
      const payload = {
        side: p.side,
        confidence: p.confidence,
        reason: p.reason,
        salt: randomBytes(32).toString("hex"),
      };
      const record: Prediction = {
        id: randomUUID(),
        userId,
        arenaId: a.id,
        hash: hash(JSON.stringify(payload)),
        sealed: seal(payload),
        revealed: a.forecastVisibility === "open" ? payload : undefined,
        created: now(),
        updates: [],
        stake: Number(funding.amountAtomic) / 1_000_000,
        funding,
      };
      s.predictions.push(record);
      a.transactions.push({
        signature: funding.signature,
        kind: "usdc-prediction",
        at: now(),
      });
      addActivity(
        s,
        userId,
        "prediction",
        a.forecastVisibility === "open"
          ? "published an original prediction"
          : "sealed an independent prediction",
        a.id,
      );
      return { hash: record.hash, id: record.id };
    }
    if (action === "reveal") {
      if (a.sample) throw Error("Create your own market to run a new lifecycle");
      if (a.stage !== "COMMITMENT_OPEN")
        throw Error("This market has already revealed");
      const count = s.predictions.filter((p) => p.arenaId === a.id).length;
      if (
        Date.now() < Date.parse(a.commitDeadline) &&
        (userId !== a.creatorId || count < a.members.length)
      )
        throw Error(
          "Reveal after everyone submits, or once the commitment deadline passes",
        );
      reveal(s, a);
      return a.snapshot;
    }
    if (action === "mindshift") {
      const p = z
        .object({
          side,
          confidence: z.number().int().min(50).max(99),
          reason: text(20, 3000),
        })
        .parse(data);
      const prediction = s.predictions.find(
        (p) => p.arenaId === a.id && p.userId === userId,
      );
      if (
        !a.snapshot ||
        !prediction ||
        a.referenceClosed ||
        a.resolution ||
        Date.now() >= Date.parse(a.deadline)
      )
        throw Error(
          "Mindshift is available after reveal and before resolution",
        );
      prediction.updates.push({ ...p, created: now() });
      addActivity(
        s,
        userId,
        "mindshift",
        "updated their conviction with new reasoning",
        a.id,
      );
      return prediction.updates;
    }
    if (action === "evidence") {
      const p = z
        .object({
          side,
          title: text(5, 160),
          body: text(15, 3000),
          url: safeUrl,
        })
        .parse(data);
      a.evidence.unshift({
        ...p,
        id: randomUUID(),
        userId,
        created: now(),
        votes: [],
        challenged: [],
      });
      addActivity(s, userId, "evidence", "added evidence to the arena", a.id);
      return a.evidence;
    }
    if (action === "evidence-vote") {
      const p = z
        .object({ id, kind: z.enum(["support", "challenge"]) })
        .parse(data);
      const e = a.evidence.find((e) => e.id === p.id);
      if (!e) throw Error("Evidence not found");
      const arr = p.kind === "support" ? e.votes : e.challenged;
      const i = arr.indexOf(userId);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(userId);
      return e;
    }
    if (action === "evidence-discuss") {
      const p = z
        .object({
          id,
          kind: z.enum(["question", "counter", "assumption", "outdated"]),
          body: text(10, 2000),
          url: safeUrl,
        })
        .parse(data);
      const evidence = a.evidence.find((e) => e.id === p.id);
      if (!evidence) throw Error("Evidence not found");
      evidence.discussion ??= [];
      if (evidence.discussion.length >= 200)
        throw Error(
          "This discussion has reached its limit. Add a new evidence record.",
        );
      const entry = {
        id: randomUUID(),
        userId,
        kind: p.kind,
        body: p.body,
        url: p.url,
        created: now(),
      };
      evidence.discussion.push(entry);
      addActivity(
        s,
        userId,
        "evidence",
        p.kind === "outdated"
          ? "flagged potentially outdated evidence"
          : "contributed to an evidence discussion",
        a.id,
      );
      return entry;
    }
    if (action === "path") {
      const p = z
        .object({
          title: text(5, 180),
          confidence: z.number().int().min(1).max(99),
          kind: z.enum(["catalyst", "alternative", "consequence"]),
          parentId: id.optional(),
        })
        .parse(data);
      if (p.parentId && !a.path.some((n) => n.id === p.parentId))
        throw Error("Parent branch not found");
      a.path.push({ ...p, id: randomUUID(), userId, votes: [] });
      addActivity(s, userId, "path", "added a branch to the Path", a.id);
      return a.path;
    }
    if (action === "path-vote") {
      const node = a.path.find((p) => p.id === id.parse(data.id));
      if (!node) throw Error("Branch not found");
      const i = node.votes.indexOf(userId);
      if (i < 0) node.votes.push(userId);
      else node.votes.splice(i, 1);
      return node;
    }
    if (action === "sophia") {
      const p = z
        .object({
          side: z.enum(["UP", "DOWN"]),
          amount: z.union([z.string(), z.number()]),
          signature: z.string().min(64).max(100),
        })
        .parse(data);
      if (
        a.sophia?.predictions.some(
          (v) => v.userId === userId && v.funding?.signature === p.signature,
        )
      )
        return { submitted: true };
      if (
        !a.sophia ||
        a.stage !== "SOPHIA_OPEN" ||
        a.sophia.status !== "OPEN" ||
        (Date.now() >= Date.parse(a.sophia.deadline) &&
          !s.verifiedFunding?.some(
            (r) =>
              r.signature === p.signature &&
              r.userId === userId &&
              r.arenaId === a.id &&
              r.layer === "sophia" &&
              r.blockTime * 1000 < Date.parse(a.sophia!.deadline),
          ))
      )
        throw Error("The Sophia prediction window is closed");
      if (a.sophia.predictions.some((p) => p.userId === userId))
        throw Error("You already submitted a consequence prediction");
      const funding = consumeUsdcFunding(
        s,
        userId,
        a.id,
        "sophia",
        p.side === "UP" ? "YES" : "NO",
        p.signature,
        p.amount,
      );
      a.sophia.predictions.push({
        userId,
        side: p.side,
        created: now(),
        funding,
      });
      a.sophia.transactions ??= [];
      a.sophia.transactions.push({
        signature: funding.signature,
        kind: "usdc-reaction-prediction",
        at: now(),
      });
      addActivity(s, userId, "sophia", "predicted the consequence", a.id);
      return { submitted: true };
    }
    if (action === "dispute") {
      const p = z.object({ reason: text(20, 3000), url: safeUrl }).parse(data);
      if (!a.resolution) throw Error("There is no resolution to challenge");
      if (a.sample) throw Error("Sample outcomes are read-only");
      if (a.stage === "VOIDED") throw Error("This market is already voided");
      if (Date.now() - Date.parse(a.resolution.at) > 86400000)
        throw Error("The 24-hour dispute window has closed");
      a.disputes.push({ ...p, id: randomUUID(), userId, created: now() });
      a.stage = "DISPUTED";
      addActivity(
        s,
        userId,
        "dispute",
        "challenged the resolution with evidence",
        a.id,
      );
      return a.disputes;
    }
    if (action === "review-dispute") {
      const p = z
        .object({
          decision: z.enum(["UPHOLD", "VOID"]),
          reason: text(20, 3000),
        })
        .parse(data);
      if (a.stage !== "DISPUTED" || !a.resolution)
        throw Error("No disputed resolution is pending");
      const allowed = (process.env.RESOLVER_WALLETS || "").split(",");
      if (
        !user.wallet ||
        !allowed.includes(user.wallet) ||
        userId === a.resolution.by
      )
        throw Error("An independent authorised resolver wallet is required");
      a.disputeReviews ??= [];
      a.disputeReviews.push({ ...p, by: userId, at: now() });
      if (p.decision === "UPHOLD") {
        a.stage = a.sophia?.result ? "COMPLETED" : "SOPHIA_OPEN";
      } else {
        a.stage = "VOIDED";
        if (a.sophia) {
          a.sophia.result = "VOID";
          a.sophia.status = "VOID";
        }
      }
      addActivity(
        s,
        userId,
        "dispute-review",
        `reviewed the dispute: ${p.decision}`,
        a.id,
      );
      return a;
    }
    if (action === "resolve") {
      const p = z
        .object({
          side,
          url: safeUrl.refine(Boolean, "Resolution evidence is required"),
          reason: text(20, 3000),
        })
        .parse(data);
      if (a.sample) throw Error("Sample outcomes are read-only");
      if (a.correlation) {
        const outcome = correlationOutcome(a.correlation, s.arenas);
        if (!outcome.side || outcome.side !== p.side)
          throw Error(
            outcome.side
              ? `This combination must resolve ${outcome.side}`
              : outcome.reason,
          );
      }
      const resolverWallets = (process.env.RESOLVER_WALLETS || "").split(",");
      if (
        a.currency !== "USDC" &&
        a.source !== "private" &&
        !resolverWallets.includes(user.wallet || "__none")
      )
        throw Error("A verified authorised resolver wallet is required");
      if (
        (a.currency === "USDC" || a.source === "private") &&
        a.creatorId !== userId
      )
        throw Error("Only the market creator can propose a private market result");
      if (a.resolution) throw Error("This event is already resolved");
      if (Date.now() < Date.parse(a.deadline))
        throw Error("The event deadline has not passed");
      if (!a.snapshot)
        throw Error("Reveal or void the group commitments first");
      if (
        a.currency === "USDC" &&
        (!a.marketAddress ||
          a.chainResolution?.side !== p.side ||
          a.chainResolution.marketAddress !== a.marketAddress)
      )
        throw Error(
          "Resolve the USDC market in your wallet and verify its outcome first",
        );
      freezeCrowdBenchmark(a);
      a.resolution = { ...p, at: now(), by: userId };
      a.stage = "SOPHIA_OPEN";
      const referenceTime = Math.floor(Date.now() / 1000);
      a.sophia = {
        asset: a.asset,
        window: a.window,
        referenceTime,
        deadline: new Date((referenceTime + 180) * 1000).toISOString(),
        predictions: [],
        status: "PENDING",
      };
      addActivity(
        s,
        userId,
        "resolution",
        `resolved the event ${p.side}`,
        a.id,
      );
      return a;
    }
    if (action === "void") {
      if (
        a.creatorId !== userId ||
        a.sample ||
        a.resolution ||
        a.snapshot ||
        Date.now() < Date.parse(a.commitDeadline)
      )
        throw Error(
          "Only an expired unrevealed market can be voided by its creator",
        );
      if (a.stage === "VOIDED") throw Error("Already voided");
      a.stage = "VOIDED";
      addActivity(
        s,
        userId,
        "void",
        "voided the room; USDC refunds follow the pool’s on-chain rules",
        a.id,
      );
      return a;
    }
    if (action === "fork") {
      const clone: Arena = {
        ...a,
        marketDimension:
          a.marketDimension === "correlation" ? "event" : a.marketDimension,
        correlation: undefined,
        currency: "USDC",
        chainResolution: undefined,
        announcementGroupId: undefined,
        announcementConnectionIds: undefined,
        id: randomUUID(),
        title: a.title,
        creatorId: userId,
        group: `${user.name}'s circle`,
        source: "private",
        visibility: "private",
        invite: randomBytes(18).toString("hex"),
        invitation: undefined,
        created: now(),
        deadline: new Date(Date.now() + 86400000).toISOString(),
        commitDeadline: new Date(Date.now() + 3600000).toISOString(),
        stage: "COMMITMENT_OPEN",
        members: [userId],
        sample: false,
        snapshot: undefined,
        crowd: undefined,
        crowdAt: undefined,
        marketObservations: [],
        crowdOpening: undefined,
        crowdClosing: undefined,
        parentArenaId: undefined,
        resolution: undefined,
        sophia: undefined,
        marketAddress: undefined,
        vaultAddress: undefined,
        transactions: [],
        evidence: [],
        path: [],
        disputes: [],
        chainSnapshot: undefined,
        disputeReviews: undefined,
      };
      s.arenas.unshift(clone);
      addActivity(
        s,
        userId,
        "fork",
        "remixed an arena into a new private room",
        clone.id,
      );
      return clone;
    }
    throw Error("Unknown action");
  });
}
export async function createImportedArena(
  userId: string,
  market: {
    title: string;
    description: string;
    sourceId: string;
    sourceUrl: string;
    crowd: number;
    deadline: string;
    volume: string;
    closed: boolean;
  },
  group: string,
  asset = "BTC",
  window = 900,
) {
  const title = text(12, 160).parse(market.title),
    name = text(2, 60).parse(group),
    deadline = date.parse(market.deadline);
  if (market.closed || Date.parse(deadline) < Date.now() + 3600000)
    throw Error("Choose an open market closing at least one hour from now");
  z.enum(["BTC", "ETH", "SOL"]).parse(asset);
  z.number().int().min(60).max(86400).parse(window);
  return await mutate((s) => {
    if (!s.profiles.some((p) => p.id === userId))
      throw Error("Profile required");
    const arena: Arena = {
      currency: "USDC",
      id: randomUUID(),
      title,
      description: market.description,
      category: "Other",
      source: "polymarket",
      sourceId: market.sourceId,
      sourceUrl: market.sourceUrl,
      creatorId: userId,
      group: name,
      visibility: "private",
      invite: randomBytes(18).toString("hex"),
      stage: "COMMITMENT_OPEN",
      deadline,
      commitDeadline: new Date(
        Math.min(Date.now() + 86400000, Date.parse(deadline) - 600000),
      ).toISOString(),
      minimum: 2,
      asset,
      window,
      yesCondition:
        market.description ||
        "Official external source resolves YES under its published rules.",
      noCondition:
        "Official external source resolves NO under its published rules.",
      resolutionSource: market.sourceUrl,
      created: now(),
      members: [userId],
      crowd: market.crowd,
      crowdAt: now(),
      volume: market.volume,
      image: asset.toLowerCase() === "btc" ? "bitcoin" : asset.toLowerCase(),
      evidence: [],
      path: [],
      transactions: [],
      disputes: [],
    };
    recordMarketObservation(arena, {
      crowd: market.crowd,
      crowdAt: arena.crowdAt!,
      volume: market.volume,
    });
    s.arenas.unshift(arena);
    addActivity(
      s,
      userId,
      "import",
      "imported a Polymarket reference market",
      arena.id,
    );
    return arena;
  });
}
export async function completeSophia(
  arenaId: string,
  reference: Observation,
  ending: Observation,
) {
  return await mutate((s) => {
    const a = s.arenas.find((a) => a.id === arenaId);
    if (!a?.sophia || a.sample || a.stage === "DISPUTED")
      throw Error("Round cannot settle");
    const round = a.sophia;
    if (
      s.transactionIntents?.some(
        (i) =>
          i.arenaId === a.id &&
          i.layer === "sophia" &&
          i.kind.startsWith("commit-") &&
          ["PREPARED", "SIGNED", "SUBMITTED", "CONFIRMED"].includes(i.status),
      )
    )
      throw Error(
        "Check pending reaction transactions in Transactions before settling this round",
      );
    if (a.currency === "USDC" && !round.vaultAddress)
      throw Error("Set up the USDC reaction pool first");
    if (round.result) throw Error("Round is already settled");
    if (Date.now() / 1000 < round.referenceTime + round.window)
      throw Error("Measurement window is still open");
    validateObservation(reference, round.referenceTime);
    validateObservation(ending, round.referenceTime + round.window);
    if (
      round.reference &&
      (
        ["asset", "feedId", "price", "expo", "conf", "publishTime"] as const
      ).some((k) => round.reference![k] !== reference[k])
    )
      throw Error("The original reference observation cannot be replaced");
    const result = settlePrice(
      reference,
      ending,
      round.referenceTime,
      round.window,
    );
    Object.assign(round, {
      reference,
      ending,
      result,
      status: result === "VOID" ? "VOID" : "SETTLED",
    });
    a.stage = "COMPLETED";
    addActivity(
      s,
      a.creatorId,
      "settlement",
      `completed the Sophia round: ${result}`,
      a.id,
    );
    return round;
  });
}
export async function primeSophia(arenaId: string, reference: Observation) {
  return await mutate((s) => {
    const a = s.arenas.find((a) => a.id === arenaId);
    if (
      !a?.sophia ||
      a.sample ||
      a.stage === "DISPUTED" ||
      a.stage === "VOIDED"
    )
      throw Error("Round cannot open");
    const r = a.sophia;
    if (r.reference) return r;
    if (a.currency === "USDC")
      throw Error("The USDC reaction pool opens when its creator sets it up");
    if (Date.now() >= Date.parse(r.deadline))
      throw Error(
        "The prediction submission window has closed; no late predictions are accepted",
      );
    if (reference.asset !== r.asset)
      throw Error("Price asset does not match the round");
    validateObservation(reference, r.referenceTime);
    r.reference = reference;
    r.status = "OPEN";
    return r;
  });
}
