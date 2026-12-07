import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("a copied invitation carries a new visitor through sign-up and into the correct private arena", async ({
  page,
  browser,
  baseURL,
}, info) => {
  await page.request.post("/api/session", {
    data: { name: "Invitation host" },
  });
  const created = await page.request.post("/api/actions", {
    data: {
      action: "create",
      data: {
        title: "Will our group’s official event finish before Friday?",
        description:
          "A private forecast with an invitation that new members can open.",
        category: "Other",
        group: "Friends invitation group",
        visibility: "private",
        source: "private",
        deadline: new Date(Date.now() + 86400000).toISOString(),
        commitDeadline: new Date(Date.now() + 3600000).toISOString(),
        minimum: 2,
        asset: "BTC",
        window: 900,
        yesCondition:
          "The official finish time is before the published deadline.",
        noCondition:
          "The official finish time is not before the published deadline.",
        resolutionSource: "Official published finish record",
      },
    },
  });
  expect(created.ok()).toBe(true);
  const { result: room } = await created.json();
  await page.goto(`/arena/${room.id}`);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  const url = await page
    .getByLabel("Invitation link", { exact: true })
    .inputValue();
  expect(url).toBe(`${baseURL}/invite/${room.invite}`);
  await expect(
    page.getByRole("button", { name: "Copy invite link" }),
  ).toBeVisible();
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto(url);
  await expect(
    guestPage.getByRole("heading", { name: room.title, exact: true }),
  ).toBeVisible();
  const before = await (await guest.request.get(`${baseURL}/api/state`)).json();
  expect(before.arenas.some((a: { id: string }) => a.id === room.id)).toBe(
    false,
  );
  expect(
    (
      await new AxeBuilder({ page: guestPage })
        .include(".invitation-landing")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await guestPage.screenshot({
    path: `test-results/${info.project.name}-invitation.png`,
    fullPage: true,
  });
  await guestPage
    .getByRole("button", { name: "Join and get started", exact: true })
    .click();
  await guestPage
    .getByLabel("Your display name")
    .fill("Invited new forecaster");
  await guestPage
    .getByRole("button", { name: "Get started", exact: true })
    .click();
  await expect(guestPage).toHaveURL(new RegExp(`/arena/${room.id}$`));
  await expect(
    guestPage.getByRole("button", {
      name: "Confirm USDC prediction",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    guestPage.getByRole("button", {
      name: "Confirm USDC prediction",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    guestPage.getByText("Connect your devnet wallet to predict with USDC.", {
      exact: true,
    }),
  ).toBeVisible();
  await guestPage.goto(`${baseURL}/?invite=${room.invite}`);
  await guestPage
    .getByRole("button", { name: "Open market", exact: true })
    .click();
  await expect(guestPage).toHaveURL(new RegExp(`/arena/${room.id}$`));
  await page.request.post("/api/actions", {
    data: {
      action: "invitation-rotate",
      data: { arenaId: room.id, hours: 1, maxUses: 1 },
    },
  });
  await guestPage.goto(url);
  await expect(
    guestPage.getByRole("heading", {
      name: "This invitation isn’t available.",
    }),
  ).toBeVisible();
  await guest.close();
});
