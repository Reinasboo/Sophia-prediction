import { randomUUID } from "node:crypto";
import { mutate } from "./store";
import type { State, Activity, Announcement } from "./domain";

export function enqueueAnnouncement(s: State, event: Activity) {
  const arena = s.arenas.find((a) => a.id === event.arenaId);
  if (
    !arena?.announcementGroupId ||
    arena.sample ||
    ![
      "announce-enabled",
      "reveal",
      "resolution",
      "dispute",
      "dispute-review",
      "void",
      "settlement",
      "reminder",
    ].includes(event.type)
  )
    return;
  const destinations = (s.platformGroups || []).filter(
    (c) =>
      c.groupId === arena.announcementGroupId &&
      arena.announcementConnectionIds?.includes(c.id),
  );
  s.announcements ??= [];
  for (const connection of destinations) {
    if (
      s.announcements.some(
        (j) => j.eventId === event.id && j.connectionId === connection.id,
      )
    )
      continue;
    const url = new URL("/", process.env.APP_URL || "http://127.0.0.1:3000");
    url.searchParams.set("invite", arena.invite);
    s.announcements.push({
      id: randomUUID(),
      eventId: event.id,
      connectionId: connection.id,
      arenaId: arena.id,
      groupId: connection.groupId,
      text: `Sophia · ${arena.title}\n\n${event.text}\n\n${url.href}\nUSDC · Solana devnet. Event and reaction pools are separate.`,
      status: "PENDING",
      attempts: 0,
      nextAttempt: Date.now(),
      updated: Date.now(),
    });
  }
}
type Sender = (url: string, init: RequestInit) => Promise<Response>;
export function enqueueDueReminders(s: State, at = Date.now()) {
  for (const arena of s.arenas) {
    if (
      !arena.announcementGroupId ||
      arena.sample ||
      ["VOIDED", "COMPLETED", "DISPUTED"].includes(arena.stage)
    )
      continue;
    const deadlines: {
      kind: string;
      time: string;
      text: string;
      window: number;
    }[] = [];
    if (!arena.snapshot && !arena.resolution)
      deadlines.push({
        kind: "commit",
        time: arena.commitDeadline,
        text: "The independent commitment window closes within one hour. Seal your original forecast before the deadline.",
        window: 3600000,
      });
    if (arena.snapshot && !arena.resolution)
      deadlines.push({
        kind: "event",
        time: arena.deadline,
        text: "The event deadline is within one hour. Review the published outcome rules and supporting evidence.",
        window: 3600000,
      });
    if (arena.sophia?.status === "OPEN" && !arena.sophia.result)
      deadlines.push({
        kind: "sophia",
        time: arena.sophia.deadline,
        text: "The Sophia consequence submission window closes within one minute. Event and consequence forecasts are scored independently.",
        window: 60000,
      });
    for (const deadline of deadlines) {
      const remaining = Date.parse(deadline.time) - at;
      if (remaining > 0 && remaining <= deadline.window)
        enqueueAnnouncement(s, {
          id: `reminder:${arena.id}:${deadline.kind}:${deadline.time}`,
          arenaId: arena.id,
          userId: arena.creatorId,
          type: "reminder",
          text: deadline.text,
          created: new Date(at).toISOString(),
        });
    }
  }
}
/** Called by an authenticated scheduler. Tests inject the provider; never treat an ambiguous send as delivered. */
export async function dispatchAnnouncements(send: Sender = fetch, limit = 10) {
  const budget = Date.now() + 40000;
  await mutate((s) => enqueueDueReminders(s));
  const outcomes: { id: string; status: string }[] = [];
  for (let i = 0; i < Math.min(limit, 25) && Date.now() < budget; i++) {
    const claimed = await mutate((s) => {
      for (const j of s.announcements || [])
        if (j.status === "SENDING" && Date.now() - j.updated > 120000) {
          j.status = "UNKNOWN";
          j.error = "Worker stopped before delivery could be confirmed";
          j.updated = Date.now();
        }
      const j = s.announcements?.find(
        (j) => j.status === "PENDING" && j.nextAttempt <= Date.now(),
      );
      if (!j) return null;
      const destination = s.platformGroups?.find(
        (c) => c.id === j.connectionId,
      );
      const arena = s.arenas.find((a) => a.id === j.arenaId);
      if (j.eventId.startsWith("reminder:") && arena) {
        const kind = j.eventId.split(":")[2];
        const deadline =
          kind === "commit"
            ? arena.commitDeadline
            : kind === "event"
              ? arena.deadline
              : arena.sophia?.deadline;
        if (
          !deadline ||
          Date.parse(deadline) <= Date.now() ||
          (kind === "commit" && !!arena.snapshot) ||
          (kind === "event" && !!arena.resolution) ||
          (kind === "sophia" && arena.sophia?.status !== "OPEN")
        ) {
          j.status = "FAILED";
          j.error = "Reminder no longer applicable";
          return { job: { ...j }, destination: null };
        }
      }
      if (
        !destination ||
        arena?.announcementGroupId !== j.groupId ||
        !arena.announcementConnectionIds?.includes(j.connectionId)
      ) {
        j.status = "FAILED";
        j.error = "Destination disconnected or room sharing disabled";
        return { job: { ...j }, destination: null };
      }
      const configured =
        destination.platform === "telegram"
          ? process.env.TELEGRAM_BOT_TOKEN
          : process.env.DISCORD_BOT_TOKEN;
      if (!configured) {
        j.nextAttempt = Date.now() + 60000;
        j.error = "Provider bot credentials are not configured";
        return { job: { ...j }, destination: null };
      }
      j.status = "SENDING";
      j.attempts++;
      j.updated = Date.now();
      return { job: { ...j }, destination };
    });
    if (!claimed) break;
    const { job, destination } = claimed;
    if (!destination) {
      outcomes.push({ id: job.id, status: job.status });
      continue;
    }
    let status: Announcement["status"] = "UNKNOWN",
      error = "",
      messageId: string | undefined,
      nextAttempt = Date.now();
    try {
      const telegram = destination.platform === "telegram";
      const response = await send(
        telegram
          ? `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`
          : `https://discord.com/api/v10/channels/${destination.channelId}/messages`,
        {
          method: "POST",
          signal: AbortSignal.timeout(15000),
          headers: {
            "Content-Type": "application/json",
            ...(telegram
              ? {}
              : { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }),
          },
          body: JSON.stringify(
            telegram
              ? {
                  chat_id: destination.channelId,
                  text: job.text,
                  link_preview_options: { is_disabled: true },
                }
              : { content: job.text, allowed_mentions: { parse: [] } },
          ),
        },
      );
      const body = await response.json().catch(() => null);
      const providerId = telegram ? body?.result?.message_id : body?.id;
      if (
        response.ok &&
        (!telegram || body?.ok === true) &&
        providerId !== undefined
      ) {
        status = "SENT";
        messageId = String(providerId);
      } else if (response.status === 429) {
        const retry =
          Number(
            telegram ? body?.parameters?.retry_after : body?.retry_after,
          ) || 60;
        status = job.attempts < 5 ? "PENDING" : "FAILED";
        nextAttempt = Date.now() + Math.max(1, Math.min(retry, 86400)) * 1000;
        error = "Provider rate limit";
      } else if (response.status >= 400 && response.status < 500) {
        status = "FAILED";
        error = `Provider rejected request (${response.status})`;
      } else
        error = "Provider did not confirm delivery; review before resending";
    } catch {
      error =
        "Delivery unconfirmed after a network interruption; review before resending";
    }
    await mutate((s) => {
      const j = s.announcements?.find((j) => j.id === job.id);
      if (j?.status === "SENDING")
        Object.assign(j, {
          status,
          error,
          messageId,
          nextAttempt,
          updated: Date.now(),
        });
    });
    outcomes.push({ id: job.id, status });
  }
  return outcomes;
}
