export type Side = "YES" | "NO";
export type Stage =
  | "COMMITMENT_OPEN"
  | "LIVE"
  | "EVENT_PENDING_RESOLUTION"
  | "SOPHIA_OPEN"
  | "COMPLETED"
  | "DISPUTED"
  | "VOIDED";
export type Profile = {
  id: string;
  name: string;
  bio: string;
  wallet?: string;
  /** Archived balances are retained only for reading pre-USDC records. */
  points?: number;
  joined: string;
  sample?: boolean;
  mergedInto?: string;
};
export type Prediction = {
  funding?: UsdcFunding;
  id: string;
  userId: string;
  arenaId: string;
  hash: string;
  sealed: string;
  created: string;
  revealed?: { side: Side; confidence: number; reason: string; salt: string };
  updates: {
    side: Side;
    confidence: number;
    reason: string;
    created: string;
  }[];
  stake: number;
  proofSignature?: string;
};
export type Evidence = {
  discussion?: {
    id: string;
    userId: string;
    kind: "question" | "counter" | "assumption" | "outdated";
    body: string;
    url: string;
    created: string;
  }[];
  id: string;
  userId: string;
  side: Side;
  title: string;
  url: string;
  body: string;
  created: string;
  votes: string[];
  challenged: string[];
};
export type PathNode = {
  id: string;
  userId: string;
  title: string;
  confidence: number;
  kind: "catalyst" | "alternative" | "consequence";
  votes: string[];
  parentId?: string;
};
export type Observation = {
  asset: string;
  feedId: string;
  price: string;
  expo: number;
  conf: string;
  publishTime: number;
  retrievedAt: number;
};
export type SophiaRound = {
  vaultAddress?: string;
  marketAddress?: string;
  transactions?: { signature: string; kind: string; at: string }[];
  asset: string;
  window: number;
  deadline: string;
  referenceTime: number;
  reference?: Observation;
  ending?: Observation;
  predictions: {
    userId: string;
    side: "UP" | "DOWN";
    created: string;
    funding?: UsdcFunding;
  }[];
  result?: "UP" | "DOWN" | "VOID";
  status: "OPEN" | "PENDING" | "SETTLED" | "VOID";
};
export type Arena = {
  forecastVisibility?: "open" | "sealed";
  marketDimension?: import("./market-network").MarketDimension;
  observationStart?: string;
  correlation?: import("./market-network").CorrelationDefinition;
  currency?: "USDC";
  chainResolution?: { side: Side; marketAddress: string; at: string };
  invitation?: { expires: string; maxUses: number; uses: number };
  parentArenaId?: string;
  marketObservations?: MarketObservation[];
  crowdOpening?: MarketObservation;
  crowdClosing?: MarketObservation;
  /** Bet cards posted into Telegram or Discord chats, refreshed when the bet changes. */
  chatCards?: {
    platform: "telegram" | "discord";
    chatId: string;
    messageId: string;
  }[];
  announcementGroupId?: string;
  announcementConnectionIds?: string[];
  id: string;
  title: string;
  description: string;
  category: string;
  source: "original" | "private" | "polymarket";
  sourceUrl?: string;
  sourceId?: string;
  creatorId: string;
  group: string;
  visibility: "public" | "private";
  invite: string;
  stage: Stage;
  deadline: string;
  commitDeadline: string;
  minimum: number;
  asset: string;
  window: number;
  yesCondition: string;
  noCondition: string;
  resolutionSource: string;
  created: string;
  members: string[];
  snapshot?: {
    yes: number;
    no: number;
    share: number;
    participants: number;
    at: string;
  };
  crowd?: number;
  crowdAt?: string;
  referenceClosed?: boolean;
  volume?: string;
  sample?: boolean;
  image: string;
  evidence: Evidence[];
  path: PathNode[];
  resolution?: {
    side: Side;
    url: string;
    reason: string;
    at: string;
    by: string;
  };
  sophia?: SophiaRound;
  marketAddress?: string;
  vaultAddress?: string;
  chainSnapshot?: {
    yesAtomic: string;
    noAtomic: string;
    yesShareBps: number;
    participants: number;
    at: string;
    signature: string;
  };
  disputeReviews?: {
    decision: "UPHOLD" | "VOID";
    reason: string;
    by: string;
    at: string;
  }[];
  transactions: { signature: string; kind: string; at: string }[];
  disputes: {
    id: string;
    userId: string;
    reason: string;
    url: string;
    created: string;
  }[];
};
export type MarketObservation = {
  at: string;
  yes: number;
  source: "polymarket" | "predict";
  sourceId: string;
  volume?: string;
};
export type Activity = {
  id: string;
  userId: string;
  arenaId?: string;
  text: string;
  type: string;
  created: string;
};
export type Group = {
  ownerId?: string;
  id: string;
  name: string;
  description: string;
  members: string[];
  invite: string;
  platform?: string;
};
export type Battle = {
  id: string;
  groupA: string;
  groupB: string;
  arenaId: string;
  status: "OPEN" | "ACCEPTED" | "COMPLETED";
  createdBy: string;
  membersA?: string[];
  membersB?: string[];
};
export function groupForecast(
  state: State,
  arenaId: string,
  members: string[],
) {
  const arena = state.arenas.find((a) => a.id === arenaId);
  const records = state.predictions.filter(
    (p) => p.arenaId === arenaId && members.includes(p.userId) && p.revealed,
  );
  const probabilities = records.map((p) =>
    p.revealed!.side === "YES"
      ? p.revealed!.confidence / 100
      : 1 - p.revealed!.confidence / 100,
  );
  const consensus = probabilities.length
    ? probabilities.reduce((a, b) => a + b, 0) / probabilities.length
    : null;
  const outcome =
    arena?.resolution && arena.stage !== "DISPUTED" && arena.stage !== "VOIDED"
      ? arena.resolution.side === "YES"
      : null;
  return {
    n: records.length,
    consensus,
    brier:
      outcome !== null && probabilities.length
        ? probabilities.reduce((sum, p) => sum + brier(p, outcome), 0) /
          probabilities.length
        : null,
    consensusBrier:
      outcome !== null && consensus !== null ? brier(consensus, outcome) : null,
  };
}
export type State = {
  strategies?: import("./desk-types").Strategy[];
  catalysts?: import("./desk-types").Catalyst[];
  networkWatches?: import("./desk-types").NetworkWatch[];
  marketRelationships?: import("./relationships").MarketRelationship[];
  transactionIntents?: import("./transaction-types").TransactionIntent[];
  verifiedFunding?: (UsdcFunding & {
    userId: string;
    arenaId: string;
    layer: "event" | "sophia";
    wallet: string;
    blockTime: number;
    side: Side;
    consumed?: string;
  })[];
  researchReports?: ResearchReport[];
  developerKeys?: {
    id: string;
    userId: string;
    name: string;
    hash: string;
    scopes: string[];
    created: string;
    expires: number;
    lastUsed?: string;
  }[];
  announcements?: Announcement[];
  groupLinkRequests?: {
    id: string;
    groupId: string;
    ownerId: string;
    platform: "telegram" | "discord";
    expires: number;
    destination?: { externalId: string; channelId: string; name: string };
  }[];
  platformGroups?: {
    id: string;
    groupId: string;
    platform: "telegram" | "discord";
    externalId: string;
    channelId: string;
    name: string;
    created: string;
  }[];
  profiles: Profile[];
  arenas: Arena[];
  predictions: Prediction[];
  groups: Group[];
  battles: Battle[];
  activity: Activity[];
  templates: { userId: string; arena: Arena }[];
  leagues: League[];
  accountMerges?: { from: string; to: string; platform: string; at: string }[];
  oracleChallenges?: OracleChallenge[];
};
export type UsdcFunding = {
  currency: "USDC";
  cluster: "devnet";
  amountAtomic: string;
  signature: string;
  vaultAddress: string;
};
export type ResearchReport = {
  id: string;
  arenaId: string;
  userId: string;
  created: string;
  model: string;
  text: string;
  citations: { start: number; end: number; url: string; title: string }[];
};
export type Announcement = {
  id: string;
  eventId: string;
  connectionId: string;
  arenaId: string;
  groupId: string;
  text: string;
  status: "PENDING" | "SENDING" | "SENT" | "FAILED" | "UNKNOWN";
  attempts: number;
  nextAttempt: number;
  updated: number;
  messageId?: string;
  error?: string;
};
export type OracleChallenge = {
  id: string;
  arenaId: string;
  userId: string;
  target: "group" | "crowd" | "member";
  targetUserId?: string;
  benchmark: number;
  benchmarkName: string;
  benchmarkAt: string;
  probability: number;
  reason: string;
  evidenceUrl: string;
  created: string;
};
export function oracleResult(state: State, challenge: OracleChallenge) {
  const a = state.arenas.find((a) => a.id === challenge.arenaId);
  if (!a?.resolution || a.stage === "DISPUTED" || a.stage === "VOIDED")
    return null;
  const outcome = a.resolution.side === "YES";
  const score = brier(challenge.probability, outcome),
    benchmark = brier(challenge.benchmark, outcome);
  return {
    score,
    benchmark,
    improved: score < benchmark,
    tie: score === benchmark,
  };
}
export function canonicalProfile(state: State, id: string) {
  const visited = new Set<string>();
  let current = id;
  while (state.profiles.find((p) => p.id === current)?.mergedInto) {
    if (visited.has(current)) throw Error("Invalid account link cycle");
    visited.add(current);
    current = state.profiles.find((p) => p.id === current)!.mergedInto!;
  }
  return current;
}
export type League = {
  id: string;
  name: string;
  groupId: string;
  creatorId: string;
  arenaIds: string[];
  memberIds: string[];
  starts: string;
  ends: string;
  cadence: "weekly" | "monthly" | "one-off";
};
export function leagueStandings(state: State, league: League) {
  const resolved = state.arenas.filter(
    (a) =>
      league.arenaIds.includes(a.id) &&
      a.resolution &&
      a.stage !== "DISPUTED" &&
      a.stage !== "VOIDED",
  );
  return league.memberIds
    .map((userId) => {
      const records = state.predictions.filter(
        (p) =>
          p.userId === userId &&
          p.revealed &&
          resolved.some((a) => a.id === p.arenaId),
      );
      const values = records.map((p) =>
        brier(
          p.revealed!.side === "YES"
            ? p.revealed!.confidence / 100
            : 1 - p.revealed!.confidence / 100,
          resolved.find((a) => a.id === p.arenaId)!.resolution!.side === "YES",
        ),
      );
      return {
        userId,
        n: records.length,
        available: resolved.length,
        score: values.length
          ? values.reduce((a, b) => a + b, 0) / values.length
          : null,
        eligible: resolved.length > 0 && records.length === resolved.length,
      };
    })
    .sort(
      (a, b) =>
        Number(b.eligible) - Number(a.eligible) ||
        (a.score ?? 1) - (b.score ?? 1) ||
        b.n - a.n,
    );
}
export function brier(confidence: number, outcome: boolean) {
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)
    throw Error("Confidence must be between 0 and 1");
  return (confidence - Number(outcome)) ** 2;
}
export function accuracy(results: boolean[]) {
  return {
    value: results.length
      ? results.filter(Boolean).length / results.length
      : null,
    n: results.length,
  };
}
export function settlePrice(
  reference: Observation,
  ending: Observation,
  referenceTime: number,
  window: number,
  tolerance = 60,
): "UP" | "DOWN" | "VOID" {
  if (reference.asset !== ending.asset || reference.feedId !== ending.feedId)
    throw Error("Price feeds do not match");
  for (const [obs, t] of [
    [reference, referenceTime],
    [ending, referenceTime + window],
  ] as const) {
    if (
      !Number.isInteger(obs.publishTime) ||
      obs.publishTime < t ||
      obs.publishTime > t + tolerance
    )
      throw Error("Missing or stale price observation");
    if (
      BigInt(obs.price) <= 0n ||
      BigInt(obs.conf) * 100n > BigInt(obs.price) * 2n
    )
      throw Error("Invalid price or excessive confidence interval");
  }
  const exp = Math.min(reference.expo, ending.expo);
  const a = BigInt(reference.price) * 10n ** BigInt(reference.expo - exp);
  const b = BigInt(ending.price) * 10n ** BigInt(ending.expo - exp);
  return b > a ? "UP" : b < a ? "DOWN" : "VOID";
}
export function validateObservation(
  observation: Observation,
  target: number,
  tolerance = 60,
) {
  if (
    !Number.isInteger(observation.expo) ||
    Math.abs(observation.expo) > 18 ||
    !Number.isInteger(observation.publishTime) ||
    observation.publishTime < target ||
    observation.publishTime > target + tolerance ||
    !/^\d+$/.test(observation.price) ||
    !/^\d+$/.test(observation.conf) ||
    BigInt(observation.price) <= 0n ||
    BigInt(observation.conf) * 100n > BigInt(observation.price) * 2n
  )
    throw Error("Missing, stale, or invalid price observation");
}
export function stats(state: State, userId: string) {
  const p = state.predictions.filter((p) => p.userId === userId);
  const resolved = p.flatMap((p) => {
    const a = state.arenas.find((a) => a.id === p.arenaId);
    return a?.resolution &&
      a.stage !== "DISPUTED" &&
      a.stage !== "VOIDED" &&
      p.revealed
      ? [
          {
            correct: p.revealed.side === a.resolution.side,
            brier: brier(
              p.revealed.side === "YES"
                ? p.revealed.confidence / 100
                : 1 - p.revealed.confidence / 100,
              a.resolution.side === "YES",
            ),
            category: a.category,
            probability:
              p.revealed.side === "YES"
                ? p.revealed.confidence / 100
                : 1 - p.revealed.confidence / 100,
            outcome: a.resolution.side === "YES",
            updateImproved: p.updates.length
              ? brier(
                  p.updates.at(-1)!.side === "YES"
                    ? p.updates.at(-1)!.confidence / 100
                    : 1 - p.updates.at(-1)!.confidence / 100,
                  a.resolution.side === "YES",
                ) <
                brier(
                  p.revealed.side === "YES"
                    ? p.revealed.confidence / 100
                    : 1 - p.revealed.confidence / 100,
                  a.resolution.side === "YES",
                )
              : null,
          },
        ]
      : [];
  });
  const sophia = state.arenas.flatMap((a) =>
    a.stage !== "DISPUTED" &&
    a.stage !== "VOIDED" &&
    a.sophia?.result &&
    a.sophia.result !== "VOID"
      ? a.sophia.predictions
          .filter((p) => p.userId === userId)
          .map((p) => p.side === a.sophia?.result)
      : [],
  );
  const bins = Array.from({ length: 5 }, (_, index) => {
    const records = resolved.filter(
      (r) => Math.min(4, Math.floor(r.probability * 5)) === index,
    );
    return {
      from: index / 5,
      to: (index + 1) / 5,
      n: records.length,
      confidence: records.length
        ? records.reduce((sum, r) => sum + r.probability, 0) / records.length
        : null,
      frequency: records.length
        ? records.filter((r) => r.outcome).length / records.length
        : null,
    };
  });
  const calibration =
    resolved.length >= 20
      ? 1 -
        bins.reduce(
          (sum, bin) =>
            sum +
            (bin.n / resolved.length) *
              Math.abs((bin.confidence || 0) - (bin.frequency || 0)),
          0,
        )
      : null;
  const updates = resolved.filter((r) => r.updateImproved !== null);
  const evidence = state.arenas
    .flatMap((a) => a.evidence)
    .filter((e) => e.userId === userId);
  const supports = evidence.reduce(
      (sum, e) => sum + e.votes.filter((id) => id !== userId).length,
      0,
    ),
    challenges = evidence.reduce(
      (sum, e) => sum + e.challenged.filter((id) => id !== userId).length,
      0,
    );
  const days = new Set(p.map((p) => p.created.slice(0, 10)));
  let streak = 0;
  const day = 86400000,
    today = Math.floor(Date.now() / day);
  let cursor = days.has(new Date(today * day).toISOString().slice(0, 10))
    ? today
    : today - 1;
  while (days.has(new Date(cursor * day).toISOString().slice(0, 10))) {
    streak++;
    cursor--;
  }
  const titles = [...new Set(resolved.map((r) => r.category))]
    .filter((category) => {
      const records = resolved.filter((r) => r.category === category);
      return (
        records.length >= 20 &&
        records.filter((r) => r.correct).length / records.length >= 0.75
      );
    })
    .map((category) => `${category} Oracle`);
  if (streak >= 3) titles.push("Consistent Mind");
  if (
    updates.length >= 5 &&
    updates.filter((r) => r.updateImproved).length / updates.length >= 0.8
  )
    titles.push("Evidence-led Thinker");
  return {
    total: p.length,
    event: accuracy(resolved.map((r) => r.correct)),
    sophia: accuracy(sophia),
    brier: resolved.length
      ? resolved.reduce((s, r) => s + r.brier, 0) / resolved.length
      : null,
    categories: resolved,
    groups: state.groups.filter((g) => g.members.includes(userId)).length,
    calibration,
    bins,
    adaptability:
      updates.length >= 5
        ? updates.filter((r) => r.updateImproved).length / updates.length
        : null,
    updateSample: updates.length,
    research:
      supports + challenges >= 10 ? supports / (supports + challenges) : null,
    researchSample: supports + challenges,
    streak,
    titles,
    participation: state.arenas.filter((a) => a.members.includes(userId)).length
      ? p.length / state.arenas.filter((a) => a.members.includes(userId)).length
      : null,
  };
}
