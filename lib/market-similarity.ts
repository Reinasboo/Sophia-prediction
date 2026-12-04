import type { Arena } from "./domain";

export type SimilarMarket = {
  id: string;
  title: string;
  reason: string;
};

type MarketTitle = Pick<Arena, "id" | "title">;

const ignored = new Set(
  "a an and are as at be before by can could did do does for from had has have how if in into is it its may might of on or should that the their then there these this those to was were what when where which who why will with would against".split(
    " ",
  ),
);

function canonical(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function keywords(value: string) {
  return new Set(
    canonical(value)
      .split(" ")
      .filter((word) => word.length > 1 && !ignored.has(word)),
  );
}

/**
 * Returns advisory matches only. The lexical score is not a probability and
 * never blocks publishing: similar wording can describe different outcomes.
 */
export function findSimilarMarkets(
  title: string,
  markets: readonly MarketTitle[],
  limit = 3,
): SimilarMarket[] {
  const query = canonical(title);
  if (query.length < 12 || !Number.isInteger(limit) || limit < 1) return [];
  const queryWords = keywords(title);
  if (queryWords.size < 3) return [];

  return markets
    .filter((market) => market.id && market.title)
    .map((market) => {
      const candidate = canonical(market.title);
      const otherWords = keywords(market.title);
      const shared = [...queryWords].filter((word) => otherWords.has(word));
      const exact = query === candidate;
      const score =
        exact || !queryWords.size || !otherWords.size
          ? Number(exact)
          : (2 * shared.length) / (queryWords.size + otherWords.size);
      return { market, exact, shared, score };
    })
    .filter(
      ({ exact, shared, score }) =>
        exact || (shared.length >= 3 && score >= 0.64),
    )
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score)
    .slice(0, limit)
    .map(({ market, exact, shared }) => ({
      id: market.id,
      title: market.title,
      reason: exact
        ? "The question wording matches an existing market."
        : `Both questions mention ${shared
            .slice(0, 4)
            .map((word) => `"${word}"`)
            .join(
              ", ",
            )}. Check the outcome rules and timing before publishing.`,
    }));
}
