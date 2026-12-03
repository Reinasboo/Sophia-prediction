import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { readState } from "@/lib/store";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const user = await sessionUser(req);
  if (!user)
    return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const s = await readState(),
    arena = s.arenas.find(
      (a) =>
        a.id === req.nextUrl.searchParams.get("arenaId") &&
        a.creatorId === user &&
        !a.sample,
    );
  if (!arena)
    return NextResponse.json(
      { error: "Only the room creator can manage announcements" },
      { status: 403 },
    );
  return NextResponse.json(
    {
      groups: s.groups
        .filter(
          (g) =>
            g.members.includes(user) &&
            s.platformGroups?.some((c) => c.groupId === g.id),
        )
        .map((g) => ({
          id: g.id,
          name: g.name,
          destinations: s
            .platformGroups!.filter((c) => c.groupId === g.id)
            .map((c) => ({ platform: c.platform, name: c.name })),
        })),
      jobs: (s.announcements || [])
        .filter((j) => j.arenaId === arena.id)
        .slice(-20)
        .reverse()
        .map((j) => ({
          id: j.id,
          status: j.status,
          attempts: j.attempts,
          error: j.error,
          messageId: j.messageId,
        })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
