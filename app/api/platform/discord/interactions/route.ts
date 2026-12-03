import { NextRequest, NextResponse, after } from "next/server";
import { verifyDiscord } from "@/lib/platform";
import { bindAccountLink } from "@/lib/account-links";
import { bindGroupLink } from "@/lib/group-links";
import { db } from "@/lib/store";
export const runtime = "nodejs";
function deferred(
  data: { id: string; application_id: string; token: string },
  work: () => Promise<string>,
) {
  if (
    !/^\d+$/.test(data.id) ||
    data.application_id !== process.env.DISCORD_CLIENT_ID ||
    typeof data.token !== "string" ||
    data.token.length > 1024
  )
    throw Error("Invalid interaction");
  after(async () => {
    let content =
      "Sophia could not verify that request. Check that the code is current and that you have the required permissions, then try again.";
    try {
      const claim = await db
        .prepare(
          "INSERT INTO platform_updates(id,created_at) VALUES(?,?) ON CONFLICT(id) DO NOTHING RETURNING id",
        )
        .get(`discord:${data.id}`, Date.now());
      if (!claim) return;
      content = await work();
    } catch {}
    try {
      const response = await fetch(
        `https://discord.com/api/v10/webhooks/${data.application_id}/${encodeURIComponent(data.token)}/messages/@original`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok)
        console.error(
          "Discord deferred response was not confirmed",
          response.status,
        );
    } catch {
      console.error("Discord deferred response could not be delivered");
    }
  });
  return NextResponse.json({ type: 5, data: { flags: 64 } });
}
export async function POST(req: NextRequest) {
  const key = process.env.DISCORD_PUBLIC_KEY;
  if (!key)
    return NextResponse.json(
      { error: "Discord is not configured" },
      { status: 503 },
    );
  const raw = await req.text();
  if (
    !verifyDiscord(
      raw,
      req.headers.get("x-signature-ed25519") || "",
      req.headers.get("x-signature-timestamp") || "",
      key,
    )
  )
    return NextResponse.json(
      { error: "Invalid interaction signature" },
      { status: 401 },
    );
  try {
    const data = JSON.parse(raw);
    if (data.type === 1) return NextResponse.json({ type: 1 });
    if (data.type !== 2)
      return NextResponse.json({
        type: 4,
        data: { content: "Open the Sophia Activity to continue.", flags: 64 },
      });
    const command = data.data?.options?.[0]?.name || "room";
    if (command === "connect") {
      const code = data.data?.options?.[0]?.options?.find(
        (o: { name: string }) => o.name === "code",
      )?.value;
      const permissions = BigInt(data.member?.permissions || "0");
      if (
        !data.guild_id ||
        !data.channel_id ||
        !(permissions & 40n) ||
        typeof code !== "string"
      )
        throw Error(
          "A server administrator or member with Manage Server permission must run connect in the destination channel.",
        );
      return deferred(data, async () => {
        await bindGroupLink(code, "discord", {
          externalId: String(data.guild_id),
          channelId: String(data.channel_id),
          name: `Discord server ${String(data.guild_id).slice(-6)} · channel ${String(data.channel_id).slice(-6)}`,
        });
        return "Server permission verified. Return to Sophia Groups and approve this destination. Announcements require a separate arena opt-in.";
      });
    }
    if (command === "link") {
      const user = data.member?.user || data.user;
      const code = data.data?.options?.[0]?.options?.find(
        (o: { name: string }) => o.name === "code",
      )?.value;
      if (!user?.id || typeof code !== "string")
        throw Error(
          "A link code and authenticated Discord identity are required",
        );
      return deferred(data, async () => {
        await bindAccountLink(
          code,
          "discord",
          String(user.id),
          String(user.global_name || user.username || "Discord account"),
        );
        return "Discord identity verified. Return to your Sophia profile, refresh link requests, and approve this exact account.";
      });
    }
    const app = process.env.APP_URL || "http://localhost:3000";
    const routes: Record<string, string> = {
      create: "/?create=1",
      import: "/?import=1",
      room: "/",
      leaderboard: "/leaderboard",
      challenge: "/battles",
    };
    return NextResponse.json({
      type: 4,
      data: {
        content: `Sophia · ${command === "leaderboard" ? "Your group’s forecasting record" : "Conviction becomes consequence."}`,
        components: [
          {
            type: 1,
            components: [
              {
                type: 2,
                style: 5,
                label: `Open ${command === "leaderboard" ? "leaderboard" : "Sophia"}`,
                url: app + (routes[command] || "/"),
              },
            ],
          },
        ],
      },
    });
  } catch {
    return NextResponse.json({
      type: 4,
      data: {
        flags: 64,
        content:
          "Sophia could not verify that request. Check the command, code and required permissions, then try again.",
      },
    });
  }
}
