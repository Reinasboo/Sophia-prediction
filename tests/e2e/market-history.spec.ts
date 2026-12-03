import { test, expect } from "@playwright/test";

test("market chart fills its panel while heading and refresh icons stay compact", async ({
  page,
}, info) => {
  await page.request.post("/api/session", {
    data: { name: "Market layout reviewer" },
  });
  const state = await (await page.request.get("/api/state")).json();
  const now = Date.now();
  const arena = {
    id: "market-icon-layout",
    title: "Will the published market result confirm this outcome?",
    description:
      "A recorded market reference used to verify chart and control layout.",
    category: "Other",
    source: "polymarket",
    sourceId: "123",
    creatorId: state.me.id,
    group: "Layout review",
    visibility: "public",
    invite: "not-a-live-invitation",
    stage: "LIVE",
    deadline: new Date(now + 86400000).toISOString(),
    commitDeadline: new Date(now - 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official event record confirms the stated outcome.",
    noCondition:
      "The official event record does not confirm the stated outcome.",
    resolutionSource: "Official event record",
    created: new Date(now - 7200000).toISOString(),
    members: [state.me.id],
    image: "architecture",
    evidence: [],
    path: [],
    transactions: [],
    disputes: [],
    crowd: 55,
    marketObservations: [
      {
        at: new Date(now - 3600000).toISOString(),
        yes: 45,
        source: "polymarket",
        sourceId: "123",
      },
      {
        at: new Date(now - 1800000).toISOString(),
        yes: 55,
        source: "polymarket",
        sourceId: "123",
      },
    ],
  };
  await page.route("**/api/state", (route) =>
    route.fulfill({ json: { ...state, arenas: [arena] } }),
  );
  await page.goto("/arena/market-icon-layout");
  const panel = page.locator(".market-history");
  await expect(panel).toBeVisible();
  const heading = await panel
    .locator(".market-history-heading-icon")
    .boundingBox();
  const refresh = await panel
    .locator(".market-history-refresh-icon")
    .boundingBox();
  const chart = await panel.locator(".market-history-chart").boundingBox();
  expect(heading!.width).toBe(20);
  expect(heading!.height).toBe(20);
  expect(refresh!.width).toBe(14);
  expect(refresh!.height).toBe(14);
  expect(chart!.width).toBeGreaterThan(200);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const refreshButton = panel.getByRole("button", {
    name: "Refresh market reference",
    exact: true,
  });
  expect((await refreshButton.boundingBox())!.height).toBeLessThan(56);
  await panel.screenshot({
    path: `test-results/${info.project.name}-market-history.png`,
  });
});
