import { test, expect } from "@playwright/test";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
test("another browser sees evidence through the shared event stream without reloading", async ({
  browser,
  baseURL,
}) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext();
  await ca.request.post(`${baseURL}/api/session`, {
    data: { name: "Realtime Alice" },
  });
  await cb.request.post(`${baseURL}/api/session`, {
    data: { name: "Realtime Bob" },
  });
  const creation = await (
    await ca.request.post(`${baseURL}/api/actions`, {
      data: {
        action: "create",
        data: {
          title: "Will the realtime group independently forecast this event?",
          description:
            "A room to verify the shared event stream updates another client.",
          category: "Other",
          group: "Realtime circle",
          visibility: "private",
          source: "private",
          deadline: new Date(Date.now() + 86400000).toISOString(),
          commitDeadline: new Date(Date.now() + 3600000).toISOString(),
          minimum: 2,
          asset: "BTC",
          window: 900,
          yesCondition:
            "The officially observed event meets the exact condition.",
          noCondition:
            "The officially observed event does not meet the condition.",
          resolutionSource: "Official published record",
        },
      },
    })
  ).json();
  await cb.request.post(`${baseURL}/api/actions`, {
    data: { action: "join-invite", data: { code: creation.result.invite } },
  });
  const page = await cb.newPage();
  await page.goto(`${baseURL}/arena/${creation.result.id}`);
  await page.getByRole("button", { name: "Evidence", exact: true }).click();
  const title = `A synchronized thesis ${Date.now()}`;
  await ca.request.post(`${baseURL}/api/actions`, {
    data: {
      action: "evidence",
      data: {
        arenaId: creation.result.id,
        side: "YES",
        title,
        body: "This evidence must reach another authenticated browser without a reload.",
        url: "https://example.com/realtime",
      },
    },
  });
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible({ timeout: 10000 });
  await ca.close();
  await cb.close();
});
test("wallet ownership rejects bad signatures and replay, then restores the original profile", async ({
  playwright,
}) => {
  const a = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3100",
      extraHTTPHeaders: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    }),
    b = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3100",
      extraHTTPHeaders: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    });
  const original = await (
    await a.post("/api/session", { data: { name: "Wallet test owner" } })
  ).json();
  await b.post("/api/session", { data: { name: "Fresh temporary profile" } });
  const pair = nacl.sign.keyPair();
  const address = new PublicKey(pair.publicKey).toBase58();
  const challenge = await (
    await a.post("/api/wallet", { data: { action: "challenge", address } })
  ).json();
  const signature = Array.from(
    nacl.sign.detached(
      new TextEncoder().encode(challenge.message),
      pair.secretKey,
    ),
  );
  expect(
    (
      await a.post("/api/wallet", {
        data: {
          action: "verify",
          address,
          token: challenge.token,
          signature: Array(64).fill(0),
        },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await a.post("/api/wallet", {
        data: { action: "verify", address, token: challenge.token, signature },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await a.post("/api/wallet", {
        data: { action: "verify", address, token: challenge.token, signature },
      })
    ).status(),
  ).toBe(400);
  const restore = await (
    await b.post("/api/wallet", { data: { action: "challenge", address } })
  ).json();
  expect(
    (
      await b.post("/api/wallet", {
        data: {
          action: "verify",
          address,
          token: restore.token,
          signature: Array.from(
            nacl.sign.detached(
              new TextEncoder().encode(restore.message),
              pair.secretKey,
            ),
          ),
        },
      })
    ).status(),
  ).toBe(200);
  const state = await (await b.get("/api/state")).json();
  expect(state.me.id).toBe(original.id);
  await a.dispose();
  await b.dispose();
});
test("two users can join and collaborate while unfunded predictions and private room leaks are rejected", async ({
  playwright,
}) => {
  const a = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3100",
      extraHTTPHeaders: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    }),
    b = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3100",
      extraHTTPHeaders: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    }),
    stranger = await playwright.request.newContext({
      baseURL: "http://127.0.0.1:3100",
      extraHTTPHeaders: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    });
  await a.post("/api/session", { data: { name: "API Alice" } });
  await b.post("/api/session", { data: { name: "API Bob" } });
  async function action(
    ctx: typeof a,
    action: string,
    data: Record<string, unknown>,
  ) {
    const r = await ctx.post("/api/actions", { data: { action, data } });
    return { status: r.status(), ...(await r.json()) };
  }
  const create = await action(a, "create", {
    title: "Will this private API test event happen?",
    description: "A controlled private event with fixed resolution criteria.",
    category: "Other",
    group: "API independent group",
    visibility: "private",
    source: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official test result records a YES.",
    noCondition: "The official test result records a NO.",
    resolutionSource: "Official test event record",
  });
  expect(create.status).toBe(200);
  const arenaId = create.result.id;
  expect(
    (await (await stranger.get("/api/state")).json()).arenas.some(
      (v: { id: string }) => v.id === arenaId,
    ),
  ).toBe(false);
  expect((await action(b, "join", { arenaId })).status).toBe(400);
  expect(
    (await action(b, "join-invite", { code: create.result.invite })).status,
  ).toBe(200);
  expect(create.result.currency).toBe("USDC");
  for (const ctx of [a, b]) {
    expect(
      (
        await action(ctx, "predict", {
          arenaId,
          side: "YES",
          confidence: 80,
          reason: "Unfunded API submission must not create a wager.",
          stake: 100,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await action(ctx, "predict", {
          arenaId,
          side: "YES",
          confidence: 80,
          reason: "A forged receipt is not a USDC commitment.",
          amount: "1",
          signature: "1".repeat(88),
        })
      ).status,
    ).toBe(400);
  }
  expect((await action(a, "reveal", { arenaId })).status).toBe(400);
  const state = await (await a.get("/api/state")).json();
  expect(state.me).not.toHaveProperty("points");
  expect(state).not.toHaveProperty("verifiedFunding");
  expect(
    state.predictions.some((p: { arenaId: string }) => p.arenaId === arenaId),
  ).toBe(false);
  expect(
    (
      await action(b, "evidence", {
        arenaId,
        side: "NO",
        title: "A counter-thesis grounded in evidence",
        body: "This is a specific independently sourced counterargument.",
        url: "https://example.com/evidence",
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await action(a, "path", {
        arenaId,
        title: "The first verifiable catalyst happens",
        confidence: 75,
        kind: "catalyst",
      })
    ).status,
  ).toBe(200);
  const csrf = await a.post("/api/actions", {
    headers: { Origin: "https://attacker.example" },
    data: { action: "join", data: { arenaId } },
  });
  expect(csrf.status()).toBe(403);
  await Promise.all([a.dispose(), b.dispose(), stranger.dispose()]);
});
