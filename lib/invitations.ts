import { readState } from "./store";
export async function invitationPreview(code: string, userId?: string) {
  if (!/^[a-f0-9]{36}$/.test(code)) return null;
  const arena = (await readState()).arenas.find(
    (a) => !a.sample && a.invite === code,
  );
  if (!arena) return null;
  const isMember = arena.members.includes(userId || "");
  if (
    !isMember &&
    arena.invitation &&
    (Date.parse(arena.invitation.expires) <= Date.now() ||
      arena.invitation.uses >= arena.invitation.maxUses)
  )
    return { unavailable: true as const };
  return {
    unavailable: false as const,
    title: arena.title,
    group: arena.group,
    memberCount: arena.members.length,
    deadline: arena.deadline,
    commitDeadline: arena.commitDeadline,
    isMember,
    closed: Date.parse(arena.commitDeadline) <= Date.now(),
    visibility: arena.visibility,
  };
}
