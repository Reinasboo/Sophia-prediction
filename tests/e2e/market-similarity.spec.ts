import { test, expect } from "@playwright/test";

test("the arena composer explains accessible similar questions without blocking creation", async ({
  page,
}) => {
  await page.request.post("/api/session", {
    data: { name: "Market similarity reviewer" },
  });
  const title = "Will the city publish its transit budget by June 30?";
  const existing = await page.request.post("/api/actions", {
    data: {
      action: "create",
      data: {
        title,
        description: "A test question with an objective public result.",
        category: "Other",
        group: "Transit observers",
        visibility: "private",
        source: "private",
        deadline: new Date(Date.now() + 72 * 3600000).toISOString(),
        commitDeadline: new Date(Date.now() + 24 * 3600000).toISOString(),
        observationStart: new Date().toISOString(),
        minimum: 2,
        asset: "BTC",
        window: 900,
        yesCondition: "The city publishes the transit budget by June 30.",
        noCondition: "The city does not publish it by June 30.",
        resolutionSource: "The city budget publication portal.",
      },
    },
  });
  expect(existing.status()).toBe(200);

  await page.goto("/");
  // Someone with markets sees "Create event" in their brief; a new visitor sees "Create an event".
  await page.getByRole("button", { name: /^Create (an )?event$/ }).first().click();
  await page.getByLabel("The question", { exact: true }).fill(title);
  const warning = page.getByRole("status", {
    name: "Similar questions to review",
  });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("The question wording matches");
  await expect(
    page.getByRole("button", { name: "Review market", exact: true }),
  ).toBeEnabled();
});
