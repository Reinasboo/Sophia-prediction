import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("event networks expose four independently funded market dimensions and correlation conditions", async ({
  page,
}, info) => {
  await page.request.post("/api/session", {
    headers: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    data: { name: "Network product tester" },
  });
  const deadline = new Date(Date.now() + 86400000).toISOString();
  const rules = {
    title: "Will the newly announced tariffs take effect?",
    description: "One macro event connected to independently traded outcomes.",
    category: "Economics",
    group: "Trade policy network",
    source: "private",
    visibility: "private",
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    deadline,
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition:
      "The published official record confirms the stated condition.",
    noCondition:
      "The published official record does not confirm the stated condition.",
    resolutionSource:
      "Official government release and published price-source methodology",
  };
  async function create(data: Record<string, unknown>) {
    const r = await page.request.post("/api/actions", {
      data: { action: "create", data: { ...rules, ...data } },
    });
    expect(r.status()).toBe(200);
    return (await r.json()).result;
  }
  const root = await create({ marketDimension: "event" });
  const action = await create({
    title: "Will China impose restrictions by the stated deadline?",
    parentArenaId: root.id,
    marketDimension: "action",
  });
  const asset = await create({
    title: "Will gold rise against its published reference price?",
    parentArenaId: root.id,
    marketDimension: "consequence",
  });
  const correlation = await create({
    title: "Will China impose restrictions while gold rises?",
    parentArenaId: root.id,
    marketDimension: "correlation",
    correlation: {
      operator: "ALL",
      windowStart: new Date(Date.now() - 60000).toISOString(),
      windowEnd: deadline,
      legs: [
        { arenaId: action.id, side: "YES" },
        { arenaId: asset.id, side: "YES" },
      ],
    },
  });
  const edge = await page.request.post("/api/actions", {
    data: {
      action: "relationship-create",
      data: {
        arenaId: root.id,
        sourceId: action.id,
        targetId: asset.id,
        type: "causal-hypothesis",
        direction: "positive",
        condition:
          "Restrictions may increase demand for gold under the stated macro assumptions.",
        invalidation:
          "A policy reversal or contradictory official demand data invalidates this thesis.",
        confidence: 65,
        windowStart: root.created,
        windowEnd: deadline,
        evidence: [
          {
            title: "Official policy evidence",
            url: "https://example.com/official-record",
          },
        ],
        provenance: {
          kind: "human-submitted",
          method: "Human assessment of the published official policy evidence.",
        },
      },
    },
  });
  expect(edge.status()).toBe(200);
  const relationship = (await edge.json()).result;
  await page.goto(`/arena/${correlation.id}`);
  await page.getByRole("button", { name: "Network", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Interactive opportunity map" }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: `Inspect market: ${action.title}`,
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: `Inspect market: ${action.title}`,
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Markets", exact: true }).click();
  for (const name of [
    "Event markets",
    "Action markets",
    "Asset & consequence markets",
    "Correlation markets",
  ])
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Every condition must happen." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Why are these connected?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("article").getByText("May cause", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("65% author confidence", { exact: true }),
  ).toBeVisible();
  await page.getByText("Review this relationship", { exact: true }).click();
  await page
    .getByLabel("Review action", { exact: true })
    .selectOption("invalidate");
  await page
    .getByLabel("What changed?", { exact: true })
    .fill(
      "New official evidence contradicts the original policy-response assumption.",
    );
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(page.locator(".relationship-card .badge")).toHaveText(
    "invalidated",
  );
  const keyResponse = await page.request.post("/api/developer/keys", {
    data: {
      action: "create",
      name: "Relationship agent",
      scopes: ["evidence:write"],
    },
  });
  expect(keyResponse.status()).toBe(200);
  const key = await keyResponse.json();
  const agentReview = await page.request.post(
    `/api/v1/arenas/${root.id}/actions`,
    {
      headers: { Authorization: `Bearer ${key.token}` },
      data: {
        action: "relationship-review",
        data: {
          id: relationship.id,
          action: "support",
          reason:
            "An agent adds a review without pretending to restore the invalidated thesis.",
          evidenceUrl: "https://example.com/source-review",
        },
      },
    },
  );
  expect(agentReview.status()).toBe(200);
  expect((await agentReview.json()).data.status).toBe("INVALIDATED");
  await expect(
    page.locator(".market-network").getByText("Needs a USDC pool", { exact: true }),
  ).toHaveCount(4);
  expect(
    (
      await new AxeBuilder({ page })
        .include(".market-network")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-market-network.png`,
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Add action market", exact: true })
    .click();
  await expect(
    page.getByLabel("Market dimension", { exact: true }),
  ).toHaveValue("action");
});
