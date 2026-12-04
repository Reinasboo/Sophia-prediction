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
  await page.goto(`/arena/${correlation.id}`);
  await page.getByRole("button", { name: "Network", exact: true }).click();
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
    page.getByText("Awaiting USDC pool", { exact: true }),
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
