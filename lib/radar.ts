import { z } from "zod";
const eventSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().min(1).max(500),
  endDate: z.string(),
  closed: z.boolean(),
  archived: z.boolean().optional(),
  markets: z
    .array(z.object({ closed: z.boolean(), outcomes: z.string() }))
    .optional(),
});
export async function radarEvents(send: typeof fetch = fetch) {
  const params = new URLSearchParams({
    limit: "100",
    active: "true",
    closed: "false",
    order: "volume24hr",
    ascending: "false",
    end_date_min: new Date(Date.now() + 3600000).toISOString(),
  });
  const response = await send(
    `https://gamma-api.polymarket.com/events?${params}`,
    { cache: "no-store", signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw Error(`Event provider returned ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload)) throw Error("Invalid event feed");
  const events = payload
    .flatMap((value) => {
      const parsed = eventSchema.safeParse(value);
      if (!parsed.success) return [];
      const e = parsed.data;
      if (
        e.closed ||
        e.archived ||
        !Number.isFinite(Date.parse(e.endDate)) ||
        Date.parse(e.endDate) <= Date.now() + 3600000 ||
        !e.markets?.some((m) => {
          try {
            const outcomes: unknown = JSON.parse(m.outcomes);
            return (
              !m.closed &&
              Array.isArray(outcomes) &&
              outcomes.length === 2 &&
              outcomes.some((o) => String(o).toLowerCase() === "yes") &&
              outcomes.some((o) => String(o).toLowerCase() === "no")
            );
          } catch {
            return false;
          }
        })
      )
        return [];
      return [
        {
          id: e.id,
          title: e.title,
          deadline: e.endDate,
          url: `https://polymarket.com/event/${e.slug}`,
        },
      ];
    })
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    .slice(0, 12);
  return {
    source: "Polymarket Gamma",
    retrievedAt: new Date().toISOString(),
    events,
  };
}
