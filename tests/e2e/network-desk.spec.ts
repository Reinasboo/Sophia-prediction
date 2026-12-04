import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("members construct private strategies, monitor catalysts and inspect honest funded acceptance", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const signIn = await page.request.post("/api/session", {
    headers: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    data: { name: "Event desk tester" },
  });
  expect(signIn.status()).toBe(200);
  const rules = {
    title: "Will the official policy announcement occur before the deadline?",
    description:
      "A connected event desk with explicit rules and objective sources.",
    category: "Economics",
    group: "Event desk circle",
    source: "private",
    visibility: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official published record confirms the stated outcome.",
    noCondition:
      "The official published record does not confirm the stated outcome.",
    resolutionSource:
      "The official source and its published observation methodology",
  };
  async function create(data: Record<string, unknown>) {
    const r = await page.request.post("/api/actions", {
      data: { action: "create", data: { ...rules, ...data } },
    });
    expect(r.status()).toBe(200);
    return (await r.json()).result;
  }
  const root = await create({ marketDimension: "event" });
  const response = await create({
    title: "Will the institution issue a formal response?",
    parentArenaId: root.id,
    marketDimension: "action",
  });
  const asset = await create({
    title: "Will the measurable asset outcome occur?",
    parentArenaId: root.id,
    marketDimension: "consequence",
  });
  await page.goto(`/arena/${root.id}`);
  await page.getByRole("button", { name: "Network", exact: true }).click();
  const desk = page.getByRole("region", {
    name: "Event trading desk",
    exact: true,
  });
  const mapViewport = page.getByRole("region", { name: /Market map/ });
  const rootNode = mapViewport.getByRole("button", {
    name: `Inspect market: ${root.title}`,
  });
  const [mapBounds, rootBounds] = await Promise.all([
    mapViewport.boundingBox(),
    rootNode.boundingBox(),
  ]);
  expect(mapBounds).not.toBeNull();
  expect(rootBounds).not.toBeNull();
  expect(rootBounds!.x).toBeGreaterThanOrEqual(mapBounds!.x);
  expect(rootBounds!.x + rootBounds!.width).toBeLessThanOrEqual(
    mapBounds!.x + mapBounds!.width + 1,
  );
  await desk.getByRole("button", { name: "Follow event", exact: true }).click();
  await expect(
    desk.getByRole("button", { name: "Following", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await desk
    .getByText("Build a multi-market strategy", { exact: true })
    .click();
  await desk
    .getByLabel("Strategy name", { exact: true })
    .fill("Policy response strategy");
  await desk
    .getByLabel("Your thesis", { exact: true })
    .fill(
      "The policy may trigger an institutional response and a measurable asset move.",
    );
  await desk
    .getByLabel("What would invalidate this thesis?", { exact: true })
    .fill(
      "A policy reversal or contradictory official response would invalidate this thesis.",
    );
  await desk
    .getByLabel("Leg 1 market", { exact: true })
    .selectOption(response.id);
  await desk.getByLabel("Leg 2 market", { exact: true }).selectOption(asset.id);
  await desk.getByLabel("Leg 2 outcome", { exact: true }).selectOption("NO");
  await desk.getByLabel("Leg 1 USDC allocation", { exact: true }).fill("1.5");
  await desk.getByLabel("Leg 2 USDC allocation", { exact: true }).fill("2.25");
  await desk
    .getByRole("button", { name: "Save strategy", exact: true })
    .click();
  await expect(
    desk.getByRole("heading", {
      name: "Policy response strategy",
      exact: true,
    }),
  ).toBeVisible();
  await desk
    .getByRole("button", { name: "Refresh live quotes", exact: true })
    .click();
  await expect(
    desk.getByText("This market is not available for trading", { exact: true }),
  ).toHaveCount(2);
  await expect(
    desk.getByRole("button", { name: "Review & sign leg 1", exact: true }),
  ).toBeDisabled();
  await desk.getByRole("tab", { name: "Exposure", exact: true }).click();
  await expect(
    desk.getByRole("button", { name: "Read wallet exposure", exact: true }),
  ).toBeDisabled();
  await desk.getByRole("tab", { name: "Catalysts", exact: true }).click();
  await desk.getByText("Add a catalyst to watch", { exact: true }).click();
  await desk
    .getByLabel("Catalyst title", { exact: true })
    .fill("Scheduled policy response decision");
  await desk
    .getByLabel("Actor or institution", { exact: true })
    .fill("Policy institution");
  await desk
    .getByLabel("What should we watch for?", { exact: true })
    .fill(
      "Watch for a formal published decision responding to the original policy.",
    );
  await desk
    .getByLabel("Official source URL", { exact: true })
    .fill("https://example.com/official-source");
  await desk
    .getByRole("checkbox", { name: response.title, exact: true })
    .check();
  await desk.getByRole("checkbox", { name: asset.title, exact: true }).check();
  await desk.getByRole("button", { name: "Add catalyst", exact: true }).click();
  await expect(
    desk.getByRole("heading", {
      name: "Scheduled policy response decision",
      exact: true,
    }),
  ).toBeVisible();
  await desk.getByText("Record a catalyst update", { exact: true }).click();
  await desk
    .getByLabel("What happened?", { exact: true })
    .fill(
      "An official published statement confirms the policy response occurred.",
    );
  await desk
    .getByLabel("Update source URL", { exact: true })
    .fill("https://example.com/official-update");
  await desk
    .getByRole("button", { name: "Record update", exact: true })
    .click();
  await expect(desk.getByText("occurred", { exact: true })).toBeVisible();
  await desk.getByRole("tab", { name: /^Updates/ }).click();
  await expect(
    desk.getByRole("heading", {
      name: "Scheduled policy response decision — occurred",
      exact: true,
    }),
  ).toBeVisible();
  await desk
    .getByRole("button", { name: "Mark all updates reviewed", exact: true })
    .click();
  await expect(
    desk.getByRole("heading", { name: "You’re up to date.", exact: true }),
  ).toBeVisible();
  await desk.getByRole("tab", { name: "On-chain proof", exact: true }).click();
  await desk
    .getByRole("button", { name: "Verify funded lifecycle", exact: true })
    .click();
  await expect(
    desk.getByRole("heading", {
      name: "Funded acceptance is still open.",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/transactions")).json()).transactions,
  ).toEqual([]);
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
    path: `test-results/${info.project.name}-event-desk.png`,
    fullPage: true,
  });
  const keyResponse = await page.request.post("/api/developer/keys", {
    data: {
      action: "create",
      name: "Event desk agent",
      scopes: ["arenas:read", "profile:read", "evidence:write", "arenas:write"],
    },
  });
  expect(keyResponse.status()).toBe(200);
  const { token } = await keyResponse.json(),
    headers = { Authorization: `Bearer ${token}` };
  const agentDesk = await page.request.get(`/api/v1/desk?rootId=${root.id}`, {
    headers,
  });
  expect(agentDesk.status()).toBe(200);
  expect((await agentDesk.json()).data.strategies).toHaveLength(1);
  const proof = await page.request.get(
    `/api/v1/acceptance?arenaId=${root.id}`,
    { headers },
  );
  expect(proof.status()).toBe(200);
  expect((await proof.json()).data.complete).toBe(false);
  expect(
    (await page.request.get(`/api/v1/portfolio?rootId=${root.id}`)).status(),
  ).toBe(401);
});
