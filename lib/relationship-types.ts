export const RELATIONSHIP_TYPES = [
  "causal-hypothesis",
  "conditional",
  "correlated",
  "contradictory",
  "sequential",
] as const;
export const RELATIONSHIP_LABELS = {
  "causal-hypothesis": "May cause",
  conditional: "Changes the likelihood of",
  correlated: "May move with",
  contradictory: "Cannot both be true under these rules",
  sequential: "Must precede",
} as const;
