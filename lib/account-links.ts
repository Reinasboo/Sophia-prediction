import { randomBytes } from "node:crypto";
import { db, hash, mutate, readState } from "./store";
import { canonicalProfile, type State } from "./domain";
import { addActivity } from "./services";
type LinkRow = {
  token_hash: string;
  user_id: string;
  platform: "telegram" | "discord";
  external_id: string | null;
  external_name: string | null;
  expires: number;
  confirmed: number;
};
export async function prepareAccountLink(
  userId: string,
  platform: "telegram" | "discord",
) {
  const code = randomBytes(24).toString("hex");
  const expires = Date.now() + 600000;
  await db
    .prepare(
      "INSERT INTO platform_links(token_hash,user_id,platform,expires) VALUES(?,?,?,?)",
    )
    .run(hash(code), userId, platform, expires);
  return { code, expires, platform };
}
export async function bindAccountLink(
  code: string,
  platform: "telegram" | "discord",
  externalId: string,
  name: string,
) {
  if (!/^[a-f0-9]{48}$/.test(code) || !/^\d{1,24}$/.test(externalId))
    throw Error("Invalid account link request");
  const row = await db
    .prepare(
      "UPDATE platform_links SET external_id=?,external_name=? WHERE token_hash=? AND platform=? AND external_id IS NULL AND confirmed=0 AND expires>? RETURNING user_id",
    )
    .get(externalId, name.slice(0, 80), hash(code), platform, Date.now());
  if (!row)
    throw Error(
      "Link code expired, was already used, or belongs to a different platform",
    );
  return { ready: true };
}
export async function listAccountLinks(userId: string) {
  const requests = await db
    .prepare(
      "SELECT token_hash,platform,external_name,expires,confirmed FROM platform_links WHERE user_id=? AND expires>? ORDER BY expires DESC",
    )
    .all(userId, Date.now());
  const s = await readState();
  const profiles = s.profiles
    .filter((p) => canonicalProfile(s, p.id) === userId)
    .map((p) => p.id);
  const accounts: Record<string, unknown>[] = [];
  for (const id of profiles)
    accounts.push(
      ...(await db
        .prepare(
          "SELECT platform,external_id FROM platform_accounts WHERE user_id=?",
        )
        .all(id)),
    );
  return {
    requests,
    accounts: accounts.map((a) => ({
      platform: a.platform,
      externalId: String(a.external_id).slice(-4),
    })),
  };
}
export function mergeAccountRecords(
  s: State,
  sourceId: string,
  targetId: string,
  platform: string,
) {
  const source = canonicalProfile(s, sourceId),
    target = canonicalProfile(s, targetId);
  if (source === target) return;
  const from = s.profiles.find((p) => p.id === source),
    to = s.profiles.find((p) => p.id === target);
  if (!from || !to || from.sample || to.sample)
    throw Error("Both account records must be valid personal profiles");
  if (from.wallet && to.wallet && from.wallet !== to.wallet)
    throw Error(
      "These profiles use different verified wallets. Their histories cannot be merged automatically.",
    );
  const own = new Set(
    s.predictions.filter((p) => p.userId === target).map((p) => p.arenaId),
  );
  if (s.predictions.some((p) => p.userId === source && own.has(p.arenaId)))
    throw Error(
      "Both profiles submitted original predictions in the same market. Those independent records cannot be merged.",
    );
  for (const a of s.arenas)
    if (
      a.sophia?.predictions.some((p) => p.userId === source) &&
      a.sophia.predictions.some((p) => p.userId === target)
    )
      throw Error(
        "Both profiles submitted predictions in the same Sophia round. Histories cannot be merged.",
      );
  const map = (id: string) => (id === source ? target : id);
  const members = (ids: string[]) => [...new Set(ids.map(map))];
  for (const p of s.predictions) if (p.userId === source) p.userId = target;
  for (const a of s.arenas) {
    a.creatorId = map(a.creatorId);
    a.members = members(a.members);
    for (const e of a.evidence) {
      e.userId = map(e.userId);
      e.votes = members(e.votes);
      e.challenged = members(e.challenged);
    }
    for (const p of a.path) {
      p.userId = map(p.userId);
      p.votes = members(p.votes);
    }
    if (a.resolution) a.resolution.by = map(a.resolution.by);
    for (const d of a.disputes) d.userId = map(d.userId);
    for (const r of a.disputeReviews || []) r.by = map(r.by);
    for (const p of a.sophia?.predictions || []) p.userId = map(p.userId);
  }
  for (const g of s.groups) {
    g.members = members(g.members);
    if (g.ownerId) g.ownerId = map(g.ownerId);
  }
  for (const request of s.groupLinkRequests || [])
    request.ownerId = map(request.ownerId);
  for (const key of s.developerKeys || []) key.userId = map(key.userId);
  for (const report of s.researchReports || [])
    report.userId = map(report.userId);
  for (const b of s.battles) {
    b.createdBy = map(b.createdBy);
    if (b.membersA) b.membersA = members(b.membersA);
    if (b.membersB) b.membersB = members(b.membersB);
  }
  for (const l of s.leagues) {
    l.creatorId = map(l.creatorId);
    l.memberIds = members(l.memberIds);
  }
  for (const e of s.activity) e.userId = map(e.userId);
  for (const c of s.oracleChallenges || []) {
    c.userId = map(c.userId);
    if (c.targetUserId) c.targetUserId = map(c.targetUserId);
  }
  for (const t of s.templates) t.userId = map(t.userId);
  for (const relationship of s.marketRelationships || []) {
    relationship.createdBy = map(relationship.createdBy);
    for (const entry of relationship.history) entry.by = map(entry.by);
  }
  for (const strategy of s.strategies || [])
    strategy.userId = map(strategy.userId);
  for (const catalyst of s.catalysts || []) {
    catalyst.createdBy = map(catalyst.createdBy);
    for (const entry of catalyst.history) entry.by = map(entry.by);
  }
  for (const watch of s.networkWatches || []) watch.userId = map(watch.userId);
  s.networkWatches = s.networkWatches?.filter(
    (w, i, all) =>
      all.findIndex(
        (other) => other.userId === w.userId && other.rootId === w.rootId,
      ) === i,
  );
  for (const receipt of s.verifiedFunding || [])
    receipt.userId = map(receipt.userId);
  for (const intent of s.transactionIntents || [])
    intent.userId = map(intent.userId);
  to.wallet ??= from.wallet;
  from.wallet = undefined;
  from.mergedInto = target;
  s.accountMerges ??= [];
  s.accountMerges.push({
    from: source,
    to: target,
    platform,
    at: new Date().toISOString(),
  });
}
export async function approveAccountLink(userId: string, tokenHash: string) {
  const row = (await db
    .prepare(
      "SELECT * FROM platform_links WHERE token_hash=? AND user_id=? AND expires>?",
    )
    .get(tokenHash, userId, Date.now())) as LinkRow | undefined;
  if (!row?.external_id || row.confirmed)
    throw Error("No verified, pending link request is available");
  const existing = (await db
    .prepare(
      "SELECT user_id FROM platform_accounts WHERE platform=? AND external_id=?",
    )
    .get(row.platform, row.external_id)) as { user_id: string } | undefined;
  if (existing)
    await mutate((s) => {
      mergeAccountRecords(s, existing.user_id, userId, row.platform);
      addActivity(
        s,
        userId,
        "account-link",
        `linked a verified ${row.platform} identity`,
      );
    });
  await db
    .prepare(
      "INSERT INTO platform_accounts(platform,external_id,user_id) VALUES(?,?,?) ON CONFLICT(platform,external_id) DO NOTHING",
    )
    .run(row.platform, row.external_id, userId);
  const actual = (await db
    .prepare(
      "SELECT user_id FROM platform_accounts WHERE platform=? AND external_id=?",
    )
    .get(row.platform, row.external_id)) as { user_id: string };
  const state = await readState();
  if (canonicalProfile(state, actual.user_id) !== userId)
    throw Error(
      "This platform identity was linked elsewhere. Start a fresh request.",
    );
  await db
    .prepare(
      "UPDATE platform_links SET confirmed=1 WHERE token_hash=? AND user_id=?",
    )
    .run(tokenHash, userId);
  return { linked: true, platform: row.platform };
}
