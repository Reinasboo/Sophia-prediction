import { createHmac, timingSafeEqual } from "node:crypto";
import { act } from "./services";
import { platformUser } from "./platform";
import { mutate, readState } from "./store";
import type { Arena } from "./domain";

/**
 * Bets between friends, started from a Telegram group or Discord channel.
 *
 * `/bet Will it rain on Saturday? | 2d` creates an invite-only USDC market for the chat and
 * posts a picture card with a join button. The card is redrawn whenever someone backs a
 * side, so the chat always shows who is on YES and NO and how much USDC is in the pool.
 * Each bet is a normal Sophia market: its own PREDICT pool, rules and resolution.
 */
const HOUR = 3600_000;
export const BET_DEFAULT_MS = 24 * HOUR;
export const BET_MIN_MS = HOUR;
export const BET_MAX_MS = 7 * 24 * HOUR;

export type ParsedBet = { question: string; durationMs: number };

/** Parse "/bet <question> | <duration>", e.g. "| 45m", "| 6h", "| 2d", "| 1w". */
export function parseBet(text: string): ParsedBet {
  const body = text.replace(/^\/bet(?:@\w+)?/i, "").trim();
  const [rawQuestion, rawDuration] = body.split("|").map((p) => p.trim());
  let question = (rawQuestion || "").replace(/\s+/g, " ");
  if (question.length < 8)
    throw Error(
      "Write the bet after the command, for example:\n/bet Will Arsenal win on Saturday? | 3d",
    );
  if (!question.endsWith("?")) question += "?";
  if (question.length > 160)
    throw Error("Keep the question under 160 characters.");
  if (question.length < 12) question = `Will ${question.replace(/^will\s+/i, "")}`;
  let durationMs = BET_DEFAULT_MS;
  if (rawDuration) {
    const m = rawDuration.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(m|min|h|hr|d|day|days|w|wk)?$/);
    if (!m)
      throw Error("Set the time with minutes, hours, days or weeks, such as | 6h or | 3d.");
    const unit = m[2] || "h";
    const n = Number(m[1]);
    durationMs =
      n *
      (unit.startsWith("m") ? 60_000 : unit.startsWith("h") ? HOUR : unit.startsWith("d") ? 24 * HOUR : 7 * 24 * HOUR);
  }
  if (durationMs < BET_MIN_MS) throw Error("A bet needs at least one hour.");
  if (durationMs > BET_MAX_MS) throw Error("A bet can run for up to 7 days.");
  return { question, durationMs };
}

/** Funding stays open until shortly before the deadline, inside PREDICT's limits. */
export function betSchedule(durationMs: number, now = Date.now()) {
  const deadline = now + durationMs;
  const trading = Math.max(15 * 60_000, Math.round(durationMs * 0.1));
  return {
    deadline: new Date(deadline).toISOString(),
    commitDeadline: new Date(deadline - trading).toISOString(),
  };
}

export async function createChatBet(input: {
  platform: "telegram" | "discord";
  externalUserId: string;
  userName: string;
  chatName: string;
  text: string;
}) {
  const { question, durationMs } = parseBet(input.text);
  const userId = await platformUser(input.platform, input.externalUserId, input.userName);
  const named = (input.chatName || `${input.userName}'s friends`).trim().slice(0, 60);
  const group = named.length >= 2 ? named : "Friends";
  const arena = (await act(userId, "create", {
    title: question,
    description: `A bet between friends, started in ${group}. Back YES or NO with test USDC; the winning side shares the pool.`,
    category: "Other",
    group,
    visibility: "private",
    forecastVisibility: "open",
    ...betSchedule(durationMs),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: `YES: ${question.replace(/\?$/, "")} happens before the deadline.`,
    noCondition: "NO: it does not happen before the deadline.",
    resolutionSource:
      "Agreed by the group. The bet creator posts the evidence when resolving it in Sophia.",
    source: "private",
    marketDimension: "event",
  })) as Arena;
  return { arena, userId };
}

function appOrigin() {
  return (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
}

/** Card images are public URLs, so each is signed: a card cannot be fetched by guessing an id. */
export function cardSignature(arenaId: string) {
  return createHmac("sha256", process.env.SOPHIA_SECRET || "sophia-dev-secret")
    .update(`bet-card:${arenaId}`)
    .digest("base64url")
    .slice(0, 22);
}
export function validCardSignature(arenaId: string, signature: string) {
  const expected = Buffer.from(cardSignature(arenaId));
  const given = Buffer.from(signature || "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
export function cardImageUrl(arenaId: string, version = Date.now()) {
  return `${appOrigin()}/api/card/${arenaId}?s=${cardSignature(arenaId)}&v=${version}`;
}
export function joinUrl(arena: Arena, platform: "telegram" | "discord" | "web") {
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME;
  if (platform === "telegram" && bot)
    return `https://t.me/${bot}?start=${arena.invite}`;
  return `${appOrigin()}/?invite=${arena.invite}`;
}

export function cardCaption(arena: Arena) {
  return arena.vaultAddress
    ? `${arena.title}\n\nPick a side and back it with test USDC. The winning side shares the pool when the bet resolves.`
    : `${arena.title}\n\nThe person who started this bet opens it by setting up its USDC pool in Sophia: one tap, then approve in their wallet. Join now to be ready.`;
}

async function telegram(method: string, body: unknown) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw Error("Telegram is not configured");
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const j = await r.json();
  if (!j.ok) throw Error(j.description || `Telegram ${method} failed`);
  return j.result;
}

async function discord(path: string, method: string, body?: unknown) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw Error("Discord bot is not configured");
  const r = await fetch(`https://discord.com/api/v10${path}`, {
    method,
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error(`Discord ${method} ${path} failed with ${r.status}`);
  return r.status === 204 ? null : r.json();
}

function telegramKeyboard(arena: Arena) {
  return {
    inline_keyboard: [
      [{ text: "Join and pick a side", url: joinUrl(arena, "telegram") }],
    ],
  };
}

export function discordMessage(arena: Arena) {
  return {
    embeds: [
      {
        title: arena.title,
        description:
          "Pick a side and back it with test USDC. The winning side shares the pool when the bet resolves.",
        color: 0xff8b70,
        image: { url: cardImageUrl(arena.id) },
        footer: { text: "Sophia · USDC on Solana devnet" },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Join and pick a side", url: joinUrl(arena, "discord") },
        ],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

async function remember(arenaId: string, card: NonNullable<Arena["chatCards"]>[number]) {
  await mutate((s) => {
    const a = s.arenas.find((v) => v.id === arenaId);
    if (!a) return;
    a.chatCards ??= [];
    if (!a.chatCards.some((c) => c.platform === card.platform && c.messageId === card.messageId))
      a.chatCards.push(card);
  });
}

export async function postTelegramCard(chatId: string | number, arena: Arena) {
  const message = await telegram("sendPhoto", {
    chat_id: chatId,
    photo: cardImageUrl(arena.id),
    caption: cardCaption(arena),
    reply_markup: telegramKeyboard(arena),
  });
  await remember(arena.id, {
    platform: "telegram",
    chatId: String(chatId),
    messageId: String(message.message_id),
  });
}

/** Post as the bot so the card stays editable after the interaction token expires. */
export async function postDiscordCard(channelId: string, arena: Arena) {
  const message = await discord(`/channels/${channelId}/messages`, "POST", discordMessage(arena));
  await remember(arena.id, {
    platform: "discord",
    chatId: channelId,
    messageId: String(message.id),
  });
}

/** Redraw every posted card for this bet. Failures are logged, never surfaced to the bettor. */
export async function refreshChatCards(arenaId: string) {
  const arena = (await readState()).arenas.find((a) => a.id === arenaId);
  if (!arena?.chatCards?.length) return;
  for (const card of arena.chatCards) {
    try {
      if (card.platform === "telegram")
        await telegram("editMessageMedia", {
          chat_id: card.chatId,
          message_id: Number(card.messageId),
          media: { type: "photo", media: cardImageUrl(arena.id), caption: cardCaption(arena) },
          reply_markup: telegramKeyboard(arena),
        });
      else
        await discord(`/channels/${card.chatId}/messages/${card.messageId}`, "PATCH", discordMessage(arena));
    } catch (error) {
      if (!/not modified/i.test((error as Error).message))
        console.error("Bet card refresh failed", card.platform, (error as Error).message);
    }
  }
}
