import type { Side } from "./domain";
export type Strategy = {
  id: string;
  userId: string;
  rootId: string;
  name: string;
  thesis: string;
  invalidation: string;
  created: string;
  legs: {
    id: string;
    arenaId: string;
    side: Side;
    amount: string;
    attempt: number;
  }[];
};
export type Catalyst = {
  id: string;
  rootId: string;
  createdBy: string;
  arenaIds: string[];
  title: string;
  actor: string;
  dueAt: string;
  sourceUrl: string;
  expected: string;
  status: "UPCOMING" | "OCCURRED" | "CANCELLED";
  occurredAt?: string;
  created: string;
  updated: string;
  history: {
    at: string;
    by: string;
    status: Catalyst["status"];
    reason: string;
    sourceUrl: string;
  }[];
};
export type NetworkWatch = {
  userId: string;
  rootId: string;
  since: string;
  seenAt: string;
  seenIds?: string[];
};
export type DeskAlert = {
  id: string;
  arenaId: string;
  kind: string;
  title: string;
  detail: string;
  at: string;
};
export type StrategyLegView = Strategy["legs"][number] & {
  transaction?: {
    id: string;
    status: string;
    signature?: string;
    error?: string;
  };
};
export type DeskView = {
  asOf: string;
  boundaryIds: string[];
  unreadCount: number;
  strategies: (Omit<Strategy, "legs"> & { legs: StrategyLegView[] })[];
  catalysts: (Catalyst & {
    movements: {
      arenaId: string;
      beforeAt: string;
      afterAt: string;
      changePp: number;
    }[];
  })[];
  watch: NetworkWatch | null;
  alerts: DeskAlert[];
};
export const strategyKey = (id: string, legId: string, attempt: number) =>
  `strategy:${id}:${legId}:${attempt}`;
