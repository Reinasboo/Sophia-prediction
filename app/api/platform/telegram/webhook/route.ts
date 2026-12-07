import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { platformUser } from "@/lib/platform";
import { db, readState } from "@/lib/store";
import { importMarket } from "@/lib/integrations";
import { createImportedArena } from "@/lib/services";
import { bindAccountLink } from "@/lib/account-links";
import { bindGroupLink } from "@/lib/group-links";
import { createChatBet, postTelegramCard } from "@/lib/chat-bets";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const token = process.env.TELEGRAM_BOT_TOKEN,
    secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret)
    return NextResponse.json(
      { error: "Telegram webhook is not configured" },
      { status: 503 },
    );
  const got = req.headers.get("x-telegram-bot-api-secret-token") || "";
  const digest = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(digest(secret), digest(got)))
    return NextResponse.json(
      { error: "Invalid webhook secret" },
      { status: 401 },
    );
  const data = await req.json();
  if (!Number.isSafeInteger(data.update_id))
    return NextResponse.json({ ok: true });

  const key = `telegram:${data.update_id}`;
  if (await db.prepare("SELECT id FROM platform_updates WHERE id=?").get(key))
    return NextResponse.json({ ok: true });
  const message = data.message;
  if (!message?.from?.id || typeof message.text !== "string")
    return NextResponse.json({ ok: true });
  if (
    message.from.is_bot ||
    (!message.text.startsWith("/") &&
      !/https:\/\/(?:www\.)?polymarket\.com\//i.test(message.text))
  )
    return NextResponse.json({ ok: true });
  const claimed = await db
    .prepare(
      "INSERT INTO platform_updates(id,created_at) VALUES(?,?) ON CONFLICT(id) DO NOTHING RETURNING id",
    )
    .get(key, Date.now());
  if (!claimed) return NextResponse.json({ ok: true });
  const connectCommand = message.text.match(
    /^\/connect(?:@\w+)?\s+([a-f0-9]{48})\s*$/i,
  );
  if (connectCommand) {
    let text: string;
    try {
      if (!["group", "supergroup"].includes(message.chat.type))
        throw Error(
          "Run this command in the Telegram group you want to connect.",
        );
      const response = await fetch(
        `https://api.telegram.org/bot${token}/getChatMember?chat_id=${encodeURIComponent(message.chat.id)}&user_id=${encodeURIComponent(message.from.id)}`,
        { cache: "no-store", signal: AbortSignal.timeout(5000) },
      );
      const member = await response.json();
      if (
        !response.ok ||
        !member.ok ||
        !["creator", "administrator"].includes(member.result?.status)
      )
        throw Error(
          "Only a verified Telegram group administrator can connect this chat.",
        );
      await bindGroupLink(connectCommand[1], "telegram", {
        externalId: String(message.chat.id),
        channelId: String(message.chat.id),
        name: String(message.chat.title || "Telegram group"),
      });
      text =
        "Group administrator verified. The Sophia collective owner must now review and approve this destination on the Groups page. No announcements are enabled automatically.";
    } catch (e) {
      text = (e as Error).message;
    }
    await db
      .prepare("INSERT OR IGNORE INTO platform_updates VALUES(?,?)")
      .run(key, Date.now());
    return NextResponse.json({
      method: "sendMessage",
      chat_id: message.chat.id,
      text,
    });
  }
  const linkCommand = message.text.match(
    /^\/link(?:@\w+)?\s+([a-f0-9]{48})\s*$/i,
  );
  if (linkCommand) {
    let text = "";
    try {
      if (message.chat.type !== "private")
        throw Error(
          "Send account-link codes directly to the bot, not to a group.",
        );
      await bindAccountLink(
        linkCommand[1],
        "telegram",
        String(message.from.id),
        String(message.from.first_name || "Telegram account"),
      );
      text =
        "Telegram identity verified. Return to your Sophia profile, refresh the link requests, and approve this exact account to share your history.";
    } catch (e) {
      text = (e as Error).message;
    }
    await db
      .prepare("INSERT OR IGNORE INTO platform_updates VALUES(?,?)")
      .run(key, Date.now());
    return NextResponse.json({
      method: "sendMessage",
      chat_id: message.chat.id,
      text,
    });
  }
  if (/^\/bet(?:@\w+)?(?:\s|$)/i.test(message.text)) {
    let problem = "";
    try {
      const { arena } = await createChatBet({
        platform: "telegram",
        externalUserId: String(message.from.id),
        userName: String(message.from.first_name || "Friend"),
        chatName: String(
          message.chat.title || `${message.from.first_name || "Your"}'s friends`,
        ),
        text: message.text,
      });
      await postTelegramCard(message.chat.id, arena);
    } catch (e) {
      problem = (e as Error).message;
    }
    await db
      .prepare("INSERT OR IGNORE INTO platform_updates VALUES(?,?)")
      .run(key, Date.now());
    return NextResponse.json(
      problem
        ? {
            method: "sendMessage",
            chat_id: message.chat.id,
            reply_to_message_id: message.message_id,
            text: problem,
          }
        : { ok: true },
    );
  }
  const userId = await platformUser(
    "telegram",
    String(message.from.id),
    String(message.from.first_name || "Forecaster"),
  );
  const app = process.env.APP_URL || "http://127.0.0.1:3000";
  let text = "Sophia · Your circle. The crowd. What happens next.",
    url = app;
  try {
    const match = message.text.match(
      /https:\/\/(?:www\.)?polymarket\.com\/(?:event|market)\/[A-Za-z0-9_-]+/,
    );
    if (match) {
      const market = await importMarket(match[0]);
      const arena = await createImportedArena(
        userId,
        market,
        String(
          message.chat.title || `${message.from.first_name}'s circle`,
        ).slice(0, 60),
      );
      text = `Sophia conviction room\n\n${arena.title}\n\nSubmit an independent sealed prediction, build the Path, and forecast the consequence. USDC predictions on Solana devnet. External market remains on Polymarket.`;
      url = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME
        ? `https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME}?start=${arena.invite}`
        : `${app}/?invite=${arena.invite}`;
    } else if (/^\/start(?:@\w+)?\s+[a-f0-9]{36}$/i.test(message.text)) {
      const code = message.text.trim().split(/\s+/)[1];
      url = `${app}/?invite=${code}`;
      text =
        "Your circle invited you to a Sophia arena. Open the Mini App to review the rules and seal an independent forecast.";
    } else if (message.text.startsWith("/help")) {
      text =
        "Sophia · One event. Multiple connected markets.\n\n/bet QUESTION | 2d — Start a USDC bet with this chat\n/create — Create an arena\n/import — Import a Polymarket URL\n/room — Open your latest room\n/leaderboard — Forecasting record\n/challenge — Group battles\n/link CODE — Verify your account privately\n/connect CODE — Verify a group connection as an administrator\n\nOriginal reasoning stays sealed until reveal. Fund predictions with test USDC in your connected wallet.";
    } else if (message.text.startsWith("/leaderboard"))
      url = app + "/leaderboard";
    else if (message.text.startsWith("/challenge")) url = app + "/battles";
    else if (message.text.startsWith("/create")) url = app + "/?create=1";
    else if (message.text.startsWith("/room")) {
      const arena = (await readState()).arenas.find((a) =>
        a.members.includes(userId),
      );
      if (arena) url = `${app}/?invite=${arena.invite}`;
    } else if (message.text.startsWith("/import")) {
      text = "Paste a Polymarket event URL to create a shared conviction room.";
      url = app + "/?import=1";
    }
  } catch (e) {
    text = `Sophia could not import that market: ${(e as Error).message}`;
  }
  await db
    .prepare("INSERT OR IGNORE INTO platform_updates VALUES(?,?)")
    .run(key, Date.now());
  return NextResponse.json({
    method: "sendMessage",
    chat_id: message.chat.id,
    text,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: "Open Sophia",
            ...(message.chat.type === "private" && url.startsWith(app)
              ? { web_app: { url } }
              : {
                  url:
                    url.startsWith(app) &&
                    process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME
                      ? `https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME}?start=${new URL(url).searchParams.get("invite") || "home"}`
                      : url,
                }),
          },
        ],
      ],
    },
    link_preview_options: { is_disabled: true },
  });
}
