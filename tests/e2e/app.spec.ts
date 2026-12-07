import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("all primary screens render and discovery is accessible", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "See the event. Map what follows." }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/${info.project.name}-discover.png`,
    fullPage: true,
  });
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(
    audit.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  for (const [route, heading] of [
    ["/paths", "Explore possible outcomes"],
    ["/sophia", "What happens next?"],
    ["/leaderboard", "Forecasting leaderboard"],
    ["/activity", "Recent activity"],
    ["/groups", "Your groups"],
    ["/leagues", "Make it a season."],
    ["/battles", "Group challenges"],
    ["/radar", "Upcoming events"],
    ["/integrations", "Connected services"],
  ]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route,
    ).toBe(true);
  }
});
test("discover, filters, arena tabs and responsive navigation", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    sessionStorage.setItem("sophia-examples", "1"),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Explore a connected event network.",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Technology", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Will an open-source model lead the next AI benchmark?",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Will Bitcoin reach $150,000 before 2027?",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "All markets", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Will Bitcoin reach $150,000 before 2027?",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your group and the market." }),
  ).toBeVisible();
  if (await page.getByRole("button", { name: "More", exact: true }).count())
    await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: /^Path \d/ }).click();
  await expect(
    page.getByRole("heading", { name: /more than one path/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Evidence", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Evidence and discussion" }),
  ).toBeVisible();
  // Secondary tools sit behind "More" so the core loop stays in view.
  if (await page.getByRole("button", { name: "More", exact: true }).count())
    await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Oracle", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Disagree? Put it on the record." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-oracle.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Research", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A second set of eyes." }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include(".research-agent")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole("button", { name: "Rules", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Market rules" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-arena.png`,
    fullPage: true,
  });
});
test("onboarding and a persistent private arena with invitation", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create an event", exact: true }).click();
  await page
    .getByLabel("Your display name")
    .fill(`Test forecaster ${Date.now()}`);
  await page.getByRole("button", { name: "Get started", exact: true }).click();
  await page
    .getByLabel("The question", { exact: true })
    .fill("Will BTC/USD close above $150,000 at the stated deadline?");
  await page
    .getByLabel("Context", { exact: true })
    .fill("A private group forecast with verifiable outcomes and evidence.");
  await page
    .getByLabel("Group name", { exact: true })
    .fill("Independent test circle");
  await page
    .getByLabel("YES means")
    .fill("The official BTC/USD price exceeds the exact threshold.");
  await page
    .getByLabel("NO means")
    .fill("The official BTC/USD price does not exceed that threshold.");
  await page
    .getByLabel("Resolution source", { exact: true })
    .fill("Official published BTC/USD price observation.");
  await page.getByRole("button", { name: "Review market", exact: true }).click();
  const creation = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/actions") &&
      response.request().method() === "POST" &&
      response.request().postDataJSON()?.action === "create",
  );
  // New markets default to public; private ones offer an invite link instead.
  await page
    .getByRole("button", { name: /^(Publish public market|Create and get invite link)$/ })
    .click();
  expect((await creation).status()).toBe(200);
  await expect(page).toHaveURL(/arena\//, { timeout: 15_000 });
  await expect(
    page.getByRole("heading", {
      name: "Will BTC/USD close above $150,000 at the stated deadline?",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByLabel("Why do you think so?")
    .fill(
      "My original prediction is based on objectively testable market evidence.",
    );
  await expect(
    page.getByRole("button", { name: "Confirm USDC prediction" }),
  ).toBeDisabled();
  await expect(
    page.getByText("Connect your devnet wallet to predict with USDC.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Confirm USDC prediction" }),
  ).toBeDisabled();
  const state = await (await page.request.get("/api/state")).json();
  expect(state.me).not.toHaveProperty("points");
  await page.screenshot({
    path: `test-results/${info.project.name}-sealed.png`,
    fullPage: true,
  });
});

test("group connection controls and scoped developer access are available to their owner", async ({
  page,
}, info) => {
  await page.request.post("/api/session", {
    data: { name: "Connected group owner" },
  });
  const created = await page.request.post("/api/actions", {
    data: {
      action: "group-create",
      data: {
        name: `Connected circle ${Date.now()}`,
        description: "A group whose owner controls its chat destinations.",
      },
    },
  });
  expect(created.ok()).toBe(true);
  const { result: group } = await created.json();
  await page.goto("/groups");
  const card = page.locator(".group-card").filter({
    has: page.getByRole("heading", { name: group.name, exact: true }),
  });
  await card.getByRole("button", { name: "Manage chat connections" }).click();
  await card
    .getByRole("button", { name: "Connect telegram", exact: true })
    .click();
  await expect(card.locator(".link-code code")).toHaveText(
    /^\/connect [a-f0-9]{48}$/,
  );
  await expect(
    page.getByRole("heading", { name: "A network of independent minds." }),
  ).toBeVisible();
  const keyResponse = await page.request.post("/api/developer/keys", {
    data: {
      action: "create",
      name: "Browser verification",
      scopes: ["arenas:read"],
    },
  });
  expect(keyResponse.ok()).toBe(true);
  const key = await keyResponse.json();
  const api = await page.request.get("/api/v1/arenas?limit=2", {
    headers: { Authorization: `Bearer ${key.token}` },
  });
  expect(api.status()).toBe(200);
  const apiData = (await api.json()).data;
  expect(apiData.length).toBeLessThanOrEqual(2);
  expect(apiData.every((arena: { sample?: boolean }) => !arena.sample)).toBe(
    true,
  );
  const wrongScope = await page.request.get("/api/v1/me", {
    headers: { Authorization: `Bearer ${key.token}` },
  });
  expect(wrongScope.status()).toBe(401);
  await page.request.post("/api/developer/keys", {
    data: { action: "revoke", id: key.id },
  });
  expect(
    (
      await page.request.get("/api/v1/arenas", {
        headers: { Authorization: `Bearer ${key.token}` },
      })
    ).status(),
  ).toBe(401);
  await page.screenshot({
    path: `test-results/${info.project.name}-connected-groups.png`,
    fullPage: true,
  });
  await page.goto("/profile");
  await page
    .locator("summary")
    .filter({ hasText: "Connected accounts" })
    .click();
  await page.locator("summary").filter({ hasText: "Developer access" }).click();
  await expect(
    page.getByRole("heading", { name: "Your connected accounts." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your developer access." }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include(".developer-keys")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.route("**/api/radar", (route) =>
    route.fulfill({
      json: {
        source: "Controlled provider fixture",
        retrievedAt: new Date().toISOString(),
        events: [
          {
            id: "fixture-event",
            title: "Will the official test event happen?",
            deadline: new Date(Date.now() + 86400000).toISOString(),
            url: "https://polymarket.com/event/controlled-event",
          },
        ],
      },
    }),
  );
  await page.goto("/radar");
  await page
    .getByRole("button", { name: "Load upcoming source events" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Will the official test event happen?" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Create a market from this event" })
    .click();
  await expect(page.getByLabel("Polymarket event URL")).toHaveValue(
    "https://polymarket.com/event/controlled-event",
  );
  await page.keyboard.press("Escape");
  const calendar = await page.request.get("/api/calendar");
  expect(calendar.status()).toBe(200);
  expect(await calendar.text()).toContain("BEGIN:VCALENDAR");
});

test("arena bookmarks work with the keyboard, persist, and can be removed without joining", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("sophia-examples", "1"),
  );
  await page.request.post("/api/session", {
    data: { name: "Keyboard forecaster" },
  });
  await page.goto("/");
  const save = page.getByRole("button", {
    name: "Save market: Will Bitcoin reach $150,000 before 2027?",
    exact: true,
  });
  await save.focus();
  await page.keyboard.press("Enter");
  const saved = page.getByRole("button", {
    name: "Saved market: Will Bitcoin reach $150,000 before 2027?",
    exact: true,
  });
  await expect(saved).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(saved).toHaveAttribute("aria-pressed", "true");
  await saved.focus();
  await page.keyboard.press("Enter");
  await expect(save).toHaveAttribute("aria-pressed", "false");
});

test("mobile navigation contains keyboard focus and closes with Escape", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "mobile",
    "Drawer is only shown at mobile widths",
  );
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open navigation" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  expect(
    await page.evaluate(
      () => !!document.activeElement?.closest("#primary-navigation"),
    ),
  ).toBe(true);
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(
      () => !!document.activeElement?.closest("#primary-navigation"),
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
});

test("brand library presents portable assets and working downloads on desktop and mobile", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/brand");
  await expect(
    page.getByRole("heading", { name: "Conviction, on record." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "The logo system." }),
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const kit = await page.request.get("/brand/sophia-brand-kit.zip");
  expect(kit.status()).toBe(200);
  expect((await kit.body()).subarray(0, 2).toString()).toBe("PK");
  const guide = await page.request.get(
    "/brand/guidelines/sophia-brand-guidelines.pdf",
  );
  expect(guide.status()).toBe(200);
  expect((await guide.body()).subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("link", { name: "Back to Sophia" }).click();
  if ((page.viewportSize()?.width || 1440) <= 760)
    await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("button", { name: "Sophia home", exact: true }),
  ).toBeVisible();
  if ((page.viewportSize()?.width || 1440) <= 760)
    await page.keyboard.press("Escape");
  await expect(
    page.locator('meta[property="og:image"]').first(),
  ).toHaveAttribute("content", /brand\/social\/sophia-open-graph.png/);
  expect(errors).toEqual([]);
});
