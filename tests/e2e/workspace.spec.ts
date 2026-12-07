import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("broken page links show a useful recovery screen", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "This link doesn’t lead anywhere." }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Go to workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "See the event. Map what follows." }),
  ).toBeVisible();
});

test("real workspace starts without fictional participation and examples require an explicit choice", async ({
  page,
}) => {
  const state = await (await page.request.get("/api/state")).json();
  expect(state.arenas.every((a: { sample?: boolean }) => !a.sample)).toBe(true);
  expect(state.profiles.every((p: { sample?: boolean }) => !p.sample)).toBe(
    true,
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "See the event. Map what follows.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Will Bitcoin reach $150,000 before 2027?",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .locator(".workspace-welcome")
    .getByRole("button", { name: "Explore a guided example" })
    .click();
  await expect(page.locator(".example-mode")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Will Bitcoin reach $150,000 before 2027?",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .locator(".example-mode")
    .getByRole("button", { name: "Return to workspace" })
    .click();
  await expect(page.locator(".example-mode")).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Will Bitcoin reach $150,000 before 2027?",
      exact: true,
    }),
  ).toHaveCount(0);
});

test("members discuss evidence, manage invitations and create independently scored consequence rooms", async ({
  page,
}, info) => {
  await page.request.post("/api/session", {
    data: { name: "Consequence room owner" },
  });
  const title = `Will the independent source confirm the original event ${Date.now()}?`;
  const definition = {
    title,
    description:
      "A source-backed original event with separately evaluated consequences.",
    category: "Other",
    group: "Independent consequence circle",
    visibility: "private",
    source: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official event record confirms the stated outcome.",
    noCondition:
      "The official event record does not confirm the stated outcome.",
    resolutionSource: "Official published event record",
  };
  const created = await page.request.post("/api/actions", {
    data: { action: "create", data: definition },
  });
  expect(created.ok()).toBe(true);
  const { result: room } = await created.json();
  await page.request.post("/api/actions", {
    data: {
      action: "evidence",
      data: {
        arenaId: room.id,
        side: "YES",
        title: "The original official source",
        body: "The original official source supports this independently testable result.",
        url: "https://example.com/source",
      },
    },
  });
  await page.goto(`/arena/${room.id}`);
  await page.getByRole("button", { name: "Evidence", exact: true }).click();
  await page.getByRole("button", { name: "Discuss this evidence · 0" }).click();
  await page.getByLabel("Contribution type").selectOption("outdated");
  await page
    .getByLabel("Your contribution")
    .fill(
      "This source has been updated with new information after its publication.",
    );
  await page
    .getByRole("button", { name: "Add to discussion", exact: true })
    .click();
  await expect(page.locator(".evidence-source-flag")).toContainText(
    "potentially outdated",
  );
  await expect(page.locator(".evidence-thread")).toContainText(
    "This source has been updated",
  );
  expect(
    (
      await new AxeBuilder({ page })
        .include(".evidence-discussion")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole("button", { name: "Rules", exact: true }).click();
  await page.getByLabel("Maximum new members").fill("3");
  await page
    .getByRole("button", { name: "Replace invitation link", exact: true })
    .click();
  await expect(page.locator(".arena-invitation")).toContainText("0 of 3 uses");
  const after = await (await page.request.get("/api/state")).json();
  expect(
    after.arenas.find((a: { id: string }) => a.id === room.id).invite,
  ).not.toBe(room.invite);
  if (await page.getByRole("button", { name: "More", exact: true }).count())
    await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: /^Path \d/ }).click();
  await page
    .getByRole("button", { name: "Create consequence forecast", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Consequence of:");
  await page
    .getByLabel("The question", { exact: true })
    .fill(
      "Will the independently measured consequence follow the original event?",
    );
  await page
    .getByLabel("Context", { exact: true })
    .fill(
      "A separately scored prediction that does not inherit the original result.",
    );
  await page
    .getByLabel("YES means")
    .fill(
      "The official consequence measurement confirms the specific threshold.",
    );
  await page
    .getByLabel("NO means")
    .fill(
      "The official consequence measurement does not confirm the threshold.",
    );
  await page
    .getByLabel("Resolution source", { exact: true })
    .fill("Independent published consequence measurement.");
  await page.getByRole("button", { name: "Review market", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Create and get invite link",
      exact: true,
    })
    .click();
  await expect(page).not.toHaveURL(new RegExp(room.id));
  const state = await (await page.request.get("/api/state")).json();
  const child = state.arenas.find(
    (a: { parentArenaId?: string }) => a.parentArenaId === room.id,
  );
  expect(child).toBeTruthy();
  expect(child.snapshot).toBeUndefined();
  if (await page.getByRole("button", { name: "More", exact: true }).count())
    await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: /^Path \d/ }).click();
  await expect(page.locator(".consequence-parent")).toContainText(title);
  await page.screenshot({
    path: `test-results/${info.project.name}-consequence-room.png`,
    fullPage: true,
  });
});

test("arena drafts survive reopening, validate the agreement and review without prematurely creating a room", async ({
  page,
}) => {
  await page.request.post("/api/session", { data: { name: "Draft owner" } });
  await page.goto("/");
  await page.getByRole("button", { name: "Create an event", exact: true }).click();
  await page
    .getByLabel("The question", { exact: true })
    .fill("Will our next release ship by the agreed deadline?");
  await page
    .getByLabel("Context", { exact: true })
    .fill("An independently verifiable launch milestone for our product team.");
  await page.getByLabel("Group name", { exact: true }).fill("Product team");
  await page
    .getByLabel("YES means")
    .fill("The official production release is published by the deadline.");
  await page
    .getByLabel("NO means")
    .fill("The official production release is not published by the deadline.");
  await page
    .getByLabel("Resolution source", { exact: true })
    .fill("Official published release notes.");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Create an event", exact: true }).click();
  await expect(page.getByLabel("The question", { exact: true })).toHaveValue(
    "Will our next release ship by the agreed deadline?",
  );
  await expect(page.locator(".draft-status")).toContainText(
    "Draft saved on this device",
  );
  await page
    .getByLabel("Event deadline", { exact: true })
    .fill("2020-01-01T10:00");
  await page.getByRole("button", { name: "Review market", exact: true }).click();
  await expect(
    page.getByText("The event deadline must be after predictions close.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByLabel("Event deadline", { exact: true })
    .fill(
      // Within PREDICT's 30-day trading limit after predictions close.
      new Date(Date.now() + 3 * 86400000 - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
  await page.getByRole("button", { name: "Review market", exact: true }).click();
  await expect(page.locator(".composer-review")).toContainText(
    "Official published release notes.",
  );
  // New markets are public by default.
  await expect(page.locator(".composer-review")).toContainText("public");
  const state = await (await page.request.get("/api/state")).json();
  expect(
    state.arenas.some(
      (a: { title: string }) =>
        a.title === "Will our next release ship by the agreed deadline?",
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Edit details", exact: true }).click();
  await expect(page.getByLabel("YES means")).toHaveValue(
    "The official production release is published by the deadline.",
  );
});
