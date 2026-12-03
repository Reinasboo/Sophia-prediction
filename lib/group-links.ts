import { randomBytes, randomUUID } from "node:crypto";
import { mutate, readState, hash } from "./store";
import { canonicalProfile, type State } from "./domain";
export function requireGroupOwner(s: State, userId: string, groupId: string) {
  const group = s.groups.find((g) => g.id === groupId);
  if (
    !group ||
    (group.ownerId || group.members[0]) !== userId ||
    s.profiles.find((p) => p.id === userId)?.sample
  )
    throw Error("Only this collective’s owner can manage connections");
  return group;
}
export async function prepareGroupLink(
  userId: string,
  groupId: string,
  platform: "telegram" | "discord",
) {
  const code = randomBytes(24).toString("hex"),
    expires = Date.now() + 600000;
  await mutate((s) => {
    requireGroupOwner(s, userId, groupId);
    s.groupLinkRequests = (s.groupLinkRequests || []).filter(
      (r) =>
        r.expires > Date.now() &&
        !(r.groupId === groupId && r.platform === platform),
    );
    s.groupLinkRequests.push({
      id: hash(code),
      ownerId: userId,
      groupId,
      platform,
      expires,
    });
  });
  return { code, expires, platform };
}
// Caller must verify platform administrator permission from its signed update/API.
export async function bindGroupLink(
  code: string,
  platform: "telegram" | "discord",
  destination: { externalId: string; channelId: string; name: string },
) {
  if (
    !/^[a-f0-9]{48}$/.test(code) ||
    !/^-?\d+$/.test(destination.externalId) ||
    !/^-?\d+$/.test(destination.channelId)
  )
    throw Error("Invalid connection code or destination");
  return mutate((s) => {
    const request = s.groupLinkRequests?.find(
      (r) =>
        r.id === hash(code) &&
        r.platform === platform &&
        r.expires > Date.now() &&
        !r.destination,
    );
    if (!request) throw Error("Connection code expired or already verified");
    requireGroupOwner(s, canonicalProfile(s, request.ownerId), request.groupId);
    request.destination = {
      ...destination,
      name: destination.name.slice(0, 100),
    };
    return true;
  });
}
export async function listGroupLinks(userId: string, groupId: string) {
  const s = await readState();
  requireGroupOwner(s, userId, groupId);
  return {
    requests: (s.groupLinkRequests || []).filter(
      (r) => r.groupId === groupId && r.expires > Date.now(),
    ),
    connections: (s.platformGroups || []).filter((r) => r.groupId === groupId),
  };
}
export async function approveGroupLink(userId: string, requestId: string) {
  return mutate((s) => {
    const r = s.groupLinkRequests?.find(
      (r) =>
        r.id === requestId && r.ownerId === userId && r.expires > Date.now(),
    );
    if (!r?.destination)
      throw Error("Verify the destination in its platform first");
    requireGroupOwner(s, userId, r.groupId);
    s.platformGroups ??= [];
    if (
      s.platformGroups.some(
        (c) =>
          c.platform === r.platform &&
          c.externalId === r.destination!.externalId,
      )
    )
      throw Error(
        "This platform group is already connected. Disconnect it before reconnecting.",
      );
    const connection = {
      id: randomUUID(),
      groupId: r.groupId,
      platform: r.platform,
      ...r.destination,
      created: new Date().toISOString(),
    };
    s.platformGroups.push(connection);
    s.groupLinkRequests = s.groupLinkRequests!.filter(
      (v) => v.id !== requestId,
    );
    return connection;
  });
}
export async function disconnectGroup(userId: string, connectionId: string) {
  await mutate((s) => {
    const c = s.platformGroups?.find((c) => c.id === connectionId);
    if (!c) throw Error("Connection not found");
    requireGroupOwner(s, userId, c.groupId);
    s.platformGroups = s.platformGroups!.filter((v) => v.id !== connectionId);
  });
}
