import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { State, Arena } from "./domain";
import type { Strategy, Catalyst, DeskView, DeskAlert } from "./desk-types";
import { strategyKey } from "./desk-types";
import { mutate, readState } from "./store";
import { networkRoot } from "./market-network";
import { usdcAtomic } from "./usdc";
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const id = text(1, 100);
const url = z.string().url().startsWith("https://").max(2000);
const date = z.string().datetime({ offset: true });
export const strategySchema = z.object({
  rootId: id,
  name: text(3, 100),
  thesis: text(20, 2000),
  invalidation: text(15, 2000),
  legs: z
    .array(
      z.object({
        arenaId: id,
        side: z.enum(["YES", "NO"]),
        amount: z.string().max(20),
      }),
    )
    .min(2)
    .max(6),
});
export const catalystSchema = z.object({
  rootId: id,
  arenaIds: z.array(id).min(1).max(8),
  title: text(5, 160),
  actor: text(2, 100),
  dueAt: date,
  sourceUrl: url,
  expected: text(15, 2000),
});
export const deskCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("strategy-create"), data: strategySchema }),
  z.object({
    action: z.literal("strategy-retry"),
    data: z.object({ id, legId: id }),
  }),
  z.object({ action: z.literal("catalyst-create"), data: catalystSchema }),
  z.object({
    action: z.literal("catalyst-update"),
    data: z.object({
      id,
      status: z.enum(["UPCOMING", "OCCURRED", "CANCELLED"]),
      reason: text(15, 2000),
      sourceUrl: url,
      occurredAt: date.optional(),
    }),
  }),
  z.object({
    action: z.literal("watch"),
    data: z.object({ rootId: id, enabled: z.boolean() }),
  }),
  z.object({
    action: z.literal("mark-read"),
    data: z.object({
      rootId: id,
      through: date,
      boundaryIds: z.array(id).max(1000).default([]),
    }),
  }),
]);
export function deskAccess(s: State, userId: string, rootId: string) {
  const root = s.arenas.find((a) => a.id === rootId);
  if (
    !root ||
    root.sample ||
    !root.members.includes(userId) ||
    networkRoot(root, s.arenas).id !== root.id
  )
    throw Error("Join this event network first");
  return root;
}
function validateMembers(
  s: State,
  userId: string,
  rootId: string,
  ids: string[],
) {
  deskAccess(s, userId, rootId);
  if (new Set(ids).size !== ids.length) throw Error("Choose distinct markets");
  for (const id of ids) {
    const a = s.arenas.find((a) => a.id === id);
    if (
      !a ||
      a.sample ||
      a.currency !== "USDC" ||
      !a.members.includes(userId) ||
      networkRoot(a, s.arenas).id !== rootId
    )
      throw Error("Join each USDC market in this network before adding it");
  }
}
export async function deskCommand(userId: string, raw: unknown) {
  const command = deskCommandSchema.parse(raw);
  return mutate((s) => {
    if (!s.profiles.some((p) => p.id === userId && !p.sample && !p.mergedInto))
      throw Error("Create your profile first");
    const at = new Date().toISOString();
    if (command.action === "strategy-create") {
      const d = command.data;
      validateMembers(
        s,
        userId,
        d.rootId,
        d.legs.map((l) => l.arenaId),
      );
      if ((s.strategies || []).filter((x) => x.userId === userId).length >= 100)
        throw Error("Maximum 100 saved strategies per profile");
      let total = 0n;
      const legs = d.legs.map((l) => {
        const rawAmount = usdcAtomic(l.amount);
        total += BigInt(rawAmount);
        return {
          ...l,
          amount: `${BigInt(rawAmount) / 1_000_000n}.${(BigInt(rawAmount) % 1_000_000n).toString().padStart(6, "0")}`,
          id: randomUUID(),
          attempt: 0,
        };
      });
      if (total > 1_000_000_000n)
        throw Error("A strategy can allocate at most 1,000 USDC");
      const strategy: Strategy = {
        ...d,
        id: randomUUID(),
        userId,
        created: at,
        legs,
      };
      (s.strategies ??= []).push(strategy);
      return strategy;
    }
    if (command.action === "strategy-retry") {
      const d = command.data,
        strategy = s.strategies?.find(
          (x) => x.id === d.id && x.userId === userId,
        ),
        leg = strategy?.legs.find((l) => l.id === d.legId);
      if (!strategy || !leg) throw Error("Strategy leg not found");
      validateMembers(
        s,
        userId,
        strategy.rootId,
        strategy.legs.map((l) => l.arenaId),
      );
      const intent = s.transactionIntents?.find(
        (i) =>
          i.userId === userId &&
          i.idempotencyKey === strategyKey(strategy.id, leg.id, leg.attempt),
      );
      if (
        !intent ||
        !(
          intent.status === "FAILED" ||
          intent.status === "CANCELLED" ||
          (intent.status === "EXPIRED" && !intent.signature)
        )
      )
        throw Error(
          "Reconcile this leg in Transactions before requesting a new attempt. Completed or ambiguous payments cannot be replaced.",
        );
      if (leg.attempt >= 100)
        throw Error(
          "This leg has reached the retry limit. Review its transaction history.",
        );
      leg.attempt++;
      return strategy;
    }
    if (command.action === "catalyst-create") {
      const d = command.data;
      validateMembers(s, userId, d.rootId, d.arenaIds);
      if (
        (s.catalysts || []).filter((c) => c.rootId === d.rootId).length >= 100
      )
        throw Error("Maximum 100 catalysts per network");
      const catalyst: Catalyst = {
        ...d,
        dueAt: new Date(d.dueAt).toISOString(),
        id: randomUUID(),
        createdBy: userId,
        created: at,
        updated: at,
        status: "UPCOMING",
        history: [
          {
            at,
            by: userId,
            status: "UPCOMING",
            reason: d.expected,
            sourceUrl: d.sourceUrl,
          },
        ],
      };
      (s.catalysts ??= []).push(catalyst);
      return catalyst;
    }
    if (command.action === "catalyst-update") {
      const d = command.data,
        c = s.catalysts?.find((c) => c.id === d.id);
      if (!c) throw Error("Catalyst not found");
      const root = deskAccess(s, userId, c.rootId);
      validateMembers(s, userId, c.rootId, c.arenaIds);
      if (c.createdBy !== userId && root.creatorId !== userId)
        throw Error(
          "Only the catalyst author or event creator can update its status",
        );
      if (
        d.status === "OCCURRED" &&
        (!d.occurredAt || Date.parse(d.occurredAt) > Date.now())
      )
        throw Error("Provide the actual occurrence time, at or before now");
      c.status = d.status;
      c.occurredAt =
        d.status === "OCCURRED"
          ? new Date(d.occurredAt!).toISOString()
          : undefined;
      c.sourceUrl = d.sourceUrl;
      c.updated = at;
      c.history.push({
        at,
        by: userId,
        status: d.status,
        reason: d.reason,
        sourceUrl: d.sourceUrl,
      });
      return c;
    }
    const d = command.data;
    deskAccess(s, userId, d.rootId);
    s.networkWatches ??= [];
    if (command.action === "watch") {
      if (
        command.data.enabled &&
        s.networkWatches.some(
          (w) => w.userId === userId && w.rootId === d.rootId,
        )
      )
        return { saved: true };
      s.networkWatches = s.networkWatches.filter(
        (w) => !(w.userId === userId && w.rootId === d.rootId),
      );
      if (command.data.enabled)
        s.networkWatches.push({
          userId,
          rootId: d.rootId,
          since: at,
          seenAt: at,
          seenIds: boundaryIds(s, userId, d.rootId, at),
        });
    } else {
      const watch = s.networkWatches.find(
        (w) => w.userId === userId && w.rootId === d.rootId,
      );
      if (!watch)
        throw Error("Follow this network before marking updates reviewed");
      if (Date.parse(command.data.through) > Date.now())
        throw Error("Review time cannot be in the future");
      const through = new Date(command.data.through).toISOString();
      if (through > watch.seenAt) {
        watch.seenAt = through;
        watch.seenIds = command.data.boundaryIds;
      } else if (through === watch.seenAt)
        watch.seenIds = [
          ...new Set([...(watch.seenIds || []), ...command.data.boundaryIds]),
        ];
    }
    return { saved: true };
  });
}
export function catalystMovements(c: Catalyst, arenas: Arena[]) {
  if (!c.occurredAt || c.status !== "OCCURRED") return [];
  const at = Date.parse(c.occurredAt);
  return c.arenaIds.flatMap((arenaId) => {
    const history =
      arenas.find((a) => a.id === arenaId)?.marketObservations || [];
    const before = history.filter((o) => Date.parse(o.at) <= at).at(-1),
      after = history.filter((o) => Date.parse(o.at) > at).at(-1);
    if (
      !before ||
      !after ||
      before.source !== after.source ||
      before.sourceId !== after.sourceId
    )
      return [];
    return [
      {
        arenaId,
        beforeAt: before.at,
        afterAt: after.at,
        changePp: Math.round((after.yes - before.yes) * 100) / 100,
      },
    ];
  });
}
export async function deskView(
  userId: string,
  rootId: string,
): Promise<DeskView> {
  const s = await readState(),
    asOf = new Date().toISOString();
  deskAccess(s, userId, rootId);
  const arenas = s.arenas.filter(
      (a) =>
        !a.sample &&
        a.members.includes(userId) &&
        networkRoot(a, s.arenas).id === rootId,
    ),
    ids = new Set(arenas.map((a) => a.id));
  const watch =
    s.networkWatches?.find((w) => w.userId === userId && w.rootId === rootId) ||
    null;
  const alerts: DeskAlert[] = [];
  const unread = (id: string, at: string) =>
    !!watch &&
    at <= asOf &&
    (at > watch.seenAt ||
      (at === watch.seenAt && !watch.seenIds?.includes(id)));
  for (const r of s.marketRelationships || [])
    if (r.rootId === rootId && ids.has(r.sourceId) && ids.has(r.targetId))
      for (const h of r.history)
        if (unread(h.id, h.at))
          alerts.push({
            id: h.id,
            arenaId: r.sourceId,
            kind: "relationship",
            title: `Relationship ${h.action}`,
            detail: h.reason,
            at: h.at,
          });
  for (const a of arenas) {
    for (const e of a.evidence)
      if (unread(e.id, e.created))
        alerts.push({
          id: e.id,
          arenaId: a.id,
          kind: "evidence",
          title: e.title,
          detail: e.body,
          at: e.created,
        });
    if (a.resolution && unread(`resolution:${a.id}`, a.resolution.at))
      alerts.push({
        id: `resolution:${a.id}`,
        arenaId: a.id,
        kind: "resolution",
        title: `${a.title} — ${a.resolution.side}`,
        detail: a.resolution.reason,
        at: a.resolution.at,
      });
  }
  const catalysts = (s.catalysts || []).filter(
    (c) => c.rootId === rootId && c.arenaIds.every((id) => ids.has(id)),
  );
  for (const c of catalysts)
    for (const [index, h] of c.history.entries())
      if (unread(`catalyst:${c.id}:${index}`, h.at))
        alerts.push({
          id: `catalyst:${c.id}:${index}`,
          arenaId: c.arenaIds[0],
          kind: "catalyst",
          title: `${c.title} — ${h.status.toLowerCase()}`,
          detail: h.reason,
          at: h.at,
        });
  return {
    asOf,
    boundaryIds: boundaryIds(s, userId, rootId, asOf),
    unreadCount: alerts.length,
    watch,
    alerts: alerts.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100),
    strategies: (s.strategies || [])
      .filter(
        (x) =>
          x.userId === userId &&
          x.rootId === rootId &&
          x.legs.every((l) => ids.has(l.arenaId)),
      )
      .map((x) => ({
        ...x,
        legs: x.legs.map((l) => {
          const t = s.transactionIntents?.find(
            (t) =>
              t.userId === userId &&
              t.idempotencyKey === strategyKey(x.id, l.id, l.attempt),
          );
          return {
            ...l,
            transaction: t
              ? {
                  id: t.id,
                  status: t.status,
                  signature: t.signature,
                  error: t.error,
                }
              : undefined,
          };
        }),
      })),
    catalysts: catalysts
      .map((c) => ({ ...c, movements: catalystMovements(c, arenas) }))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
  };
}
function boundaryIds(s: State, userId: string, rootId: string, at: string) {
  const arenas = s.arenas.filter(
      (a) =>
        !a.sample &&
        a.members.includes(userId) &&
        networkRoot(a, s.arenas).id === rootId,
    ),
    ids = new Set(arenas.map((a) => a.id));
  return [
    ...(s.marketRelationships || [])
      .filter(
        (r) =>
          r.rootId === rootId && ids.has(r.sourceId) && ids.has(r.targetId),
      )
      .flatMap((r) => r.history.filter((h) => h.at === at).map((h) => h.id)),
    ...arenas.flatMap((a) => [
      ...a.evidence.filter((e) => e.created === at).map((e) => e.id),
      ...(a.resolution?.at === at ? [`resolution:${a.id}`] : []),
    ]),
    ...(s.catalysts || [])
      .filter(
        (c) => c.rootId === rootId && c.arenaIds.every((id) => ids.has(id)),
      )
      .flatMap((c) =>
        c.history.flatMap((h, i) =>
          h.at === at ? [`catalyst:${c.id}:${i}`] : [],
        ),
      ),
  ];
}
