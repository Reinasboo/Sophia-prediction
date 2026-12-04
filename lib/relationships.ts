import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { State } from "./domain";
import { networkRoot } from "./market-network";
import { RELATIONSHIP_TYPES } from "./relationship-types";
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const source = z.object({
  title: text(3, 180),
  url: z.string().url().startsWith("https://").max(2000),
});
export const relationshipSchema = z.object({
  sourceId: text(1, 100),
  targetId: text(1, 100),
  type: z.enum(RELATIONSHIP_TYPES),
  direction: z.enum(["positive", "negative", "mixed", "unspecified"]),
  condition: text(15, 2000),
  windowStart: z.string().datetime({ offset: true }),
  windowEnd: z.string().datetime({ offset: true }),
  confidence: z.number().int().min(1).max(99),
  evidence: z.array(source).min(1).max(8),
  invalidation: text(15, 2000),
  provenance: z.object({
    kind: z.enum(["human-submitted", "data-derived", "model-suggested"]),
    method: text(10, 1000),
    model: text(1, 100).optional(),
  }),
});
export type MarketRelationship = z.output<typeof relationshipSchema> & {
  id: string;
  rootId: string;
  createdBy: string;
  created: string;
  updated: string;
  status: "ACTIVE" | "CHALLENGED" | "INVALIDATED";
  history: {
    id: string;
    by: string;
    action: "created" | "challenge" | "support" | "invalidate" | "restore";
    reason: string;
    evidenceUrl?: string;
    confidence: number;
    at: string;
  }[];
};
function access(s: State, userId: string, sourceId: string, targetId: string) {
  const source = s.arenas.find((a) => a.id === sourceId),
    target = s.arenas.find((a) => a.id === targetId);
  if (
    !source ||
    !target ||
    source.sample ||
    target.sample ||
    !source.members.includes(userId) ||
    !target.members.includes(userId)
  )
    throw Error(
      "Join both markets before proposing or reviewing their relationship",
    );
  const root = networkRoot(source, s.arenas);
  if (networkRoot(target, s.arenas).id !== root.id)
    throw Error("Both markets must belong to the same event network");
  if (source.id === target.id) throw Error("Choose two different markets");
  return root;
}
export function createRelationship(s: State, userId: string, raw: unknown) {
  const definition = relationshipSchema.parse(raw);
  const root = access(s, userId, definition.sourceId, definition.targetId);
  if (Date.parse(definition.windowStart) >= Date.parse(definition.windowEnd))
    throw Error("The relationship window must start before it ends");
  if (
    definition.provenance.kind === "model-suggested" &&
    !definition.provenance.model
  )
    throw Error("Identify the model that suggested this relationship");
  if (
    s.marketRelationships?.some(
      (r) =>
        r.status !== "INVALIDATED" &&
        r.sourceId === definition.sourceId &&
        r.targetId === definition.targetId &&
        r.type === definition.type,
    )
  )
    throw Error(
      "This relationship is already recorded. Add evidence or a review to the existing connection.",
    );
  const at = new Date().toISOString();
  const relationship: MarketRelationship = {
    ...definition,
    id: randomUUID(),
    rootId: root.id,
    createdBy: userId,
    created: at,
    updated: at,
    status: "ACTIVE",
    history: [
      {
        id: randomUUID(),
        by: userId,
        action: "created",
        reason: definition.condition,
        confidence: definition.confidence,
        at,
      },
    ],
  };
  s.marketRelationships ??= [];
  s.marketRelationships.push(relationship);
  return relationship;
}
export const relationshipReviewSchema = z.object({
  id: text(1, 100),
  action: z.enum(["challenge", "support", "invalidate", "restore"]),
  reason: text(15, 2000),
  evidenceUrl: z.string().url().startsWith("https://").max(2000).optional(),
  confidence: z.number().int().min(1).max(99).optional(),
});
export function reviewRelationship(s: State, userId: string, raw: unknown) {
  const review = relationshipReviewSchema.parse(raw),
    relationship = s.marketRelationships?.find((r) => r.id === review.id);
  if (!relationship) throw Error("Relationship not found");
  const root = access(s, userId, relationship.sourceId, relationship.targetId);
  const controls =
    userId === relationship.createdBy || userId === root.creatorId;
  if (
    (review.action === "invalidate" || review.action === "restore") &&
    !controls
  )
    throw Error(
      "Only the relationship author or event creator can invalidate or restore it",
    );
  if (review.confidence !== undefined && userId !== relationship.createdBy)
    throw Error("Only the author can revise their confidence assessment");
  if (review.action === "restore" && !review.evidenceUrl)
    throw Error(
      "Provide new supporting evidence before restoring an invalidated relationship",
    );
  if (
    review.action === "restore" &&
    s.marketRelationships?.some(
      (r) =>
        r.id !== relationship.id &&
        r.status !== "INVALIDATED" &&
        r.sourceId === relationship.sourceId &&
        r.targetId === relationship.targetId &&
        r.type === relationship.type,
    )
  )
    throw Error(
      "An active replacement already exists. Review that relationship instead.",
    );
  if (review.action === "invalidate") relationship.status = "INVALIDATED";
  else if (review.action === "restore") relationship.status = "ACTIVE";
  else if (
    review.action === "challenge" &&
    relationship.status !== "INVALIDATED"
  )
    relationship.status = "CHALLENGED";
  if (review.confidence !== undefined)
    relationship.confidence = review.confidence;
  relationship.updated = new Date().toISOString();
  relationship.history.push({
    id: randomUUID(),
    by: userId,
    action: review.action,
    reason: review.reason,
    evidenceUrl: review.evidenceUrl,
    confidence: relationship.confidence,
    at: relationship.updated,
  });
  return relationship;
}
