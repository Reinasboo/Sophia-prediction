import { randomBytes, randomUUID } from "node:crypto";
import { mutate, readState, hash, rateLimit } from "./store";
import { canonicalProfile } from "./domain";
import { publicState } from "./services";
export const DEVELOPER_SCOPES = [
  "arenas:read",
  "profile:read",
  "arenas:write",
  "forecasts:write",
  "evidence:write",
  "transactions:read",
  "transactions:prepare",
  "transactions:submit",
] as const;
export async function createDeveloperKey(
  userId: string,
  name: string,
  scopes: string[],
) {
  if (
    !name.trim() ||
    name.length > 60 ||
    !scopes.length ||
    !scopes.every((s) =>
      DEVELOPER_SCOPES.includes(s as (typeof DEVELOPER_SCOPES)[number]),
    )
  )
    throw Error("Provide a name and supported scopes");
  const token = `sophia_${randomBytes(32).toString("hex")}`,
    id = randomUUID(),
    expires = Date.now() + 90 * 86400000;
  await mutate((s) => {
    if (!s.profiles.some((p) => p.id === userId && !p.sample && !p.mergedInto))
      throw Error("A personal profile is required");
    s.developerKeys ??= [];
    s.developerKeys = s.developerKeys.filter((k) => k.expires > Date.now());
    if (s.developerKeys.filter((k) => k.userId === userId).length >= 5)
      throw Error(
        "Revoke an existing key before creating another (maximum five)",
      );
    s.developerKeys.push({
      id,
      userId,
      name: name.trim(),
      hash: hash(token),
      scopes: [...new Set(scopes)],
      created: new Date().toISOString(),
      expires,
    });
  });
  return { id, token, expires };
}
export async function listDeveloperKeys(userId: string) {
  const s = await readState();
  return (s.developerKeys || [])
    .filter((k) => k.userId === userId)
    .map(({ hash: privateHash, ...metadata }) => metadata);
}
export async function revokeDeveloperKey(userId: string, id: string) {
  await mutate((s) => {
    s.developerKeys = (s.developerKeys || []).filter(
      (k) => !(k.userId === userId && k.id === id),
    );
  });
}
export async function authenticateDeveloper(
  header: string | null,
  scope:
    | (typeof DEVELOPER_SCOPES)[number]
    | readonly (typeof DEVELOPER_SCOPES)[number][],
) {
  const token = header?.match(/^Bearer (sophia_[a-f0-9]{64})$/)?.[1];
  if (!token) throw Error("A developer Bearer token is required");
  const digest = hash(token),
    s = await readState(),
    key = s.developerKeys?.find(
      (k) => k.hash === digest && k.expires > Date.now(),
    );
  if (
    !key ||
    !(Array.isArray(scope) ? scope : [scope]).every((required) =>
      key.scopes.includes(required),
    )
  )
    throw Error("Token is invalid, expired, or lacks the required scope");
  await rateLimit(`developer:${key.id}`, 60);
  const userId = canonicalProfile(s, key.userId);
  await mutate((s) => {
    const active = s.developerKeys?.find(
      (k) => k.id === key.id && k.hash === digest && k.expires > Date.now(),
    );
    if (!active) throw Error("Token was revoked");
    active.lastUsed = new Date().toISOString();
  });
  return userId;
}
export async function developerArenaPage(
  userId: string,
  offset = 0,
  limit = 20,
) {
  const s = await publicState(userId);
  return {
    data: s.arenas.slice(offset, offset + limit).map((a) => ({
      id: a.id,
      parentArenaId: a.parentArenaId,
      marketDimension:
        a.marketDimension || (a.parentArenaId ? "consequence" : "event"),
      marketAddress: a.marketAddress,
      title: a.title,
      category: a.category,
      source: a.source,
      visibility: a.visibility,
      stage: a.stage,
      deadline: a.deadline,
      created: a.created,
      resolution: a.resolution
        ? {
            side: a.resolution.side,
            at: a.resolution.at,
            url: a.resolution.url,
          }
        : null,
    })),
    pagination: {
      offset,
      limit,
      total: s.arenas.length,
      nextOffset: offset + limit < s.arenas.length ? offset + limit : null,
    },
  };
}
