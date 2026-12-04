import { test, expect } from "@playwright/test";
test("agents discover the live schema, create an arena, contribute evidence and respect signing scopes", async ({
  page,
}) => {
  const spec = await (await page.request.get("/api/v1/openapi.json")).json();
  expect(spec.openapi).toBe("3.1.0");
  expect(spec.paths["/transactions"].post.operationId).toBe(
    "transactionCommand",
  );
  expect(spec.paths["/arenas/similar"].get.operationId).toBe(
    "findSimilarMarkets",
  );
  const guide = await page.request.get("/llms.txt");
  expect(await guide.text()).toContain("external signing provider");
  await page.request.post("/api/session", {
    headers: { "x-forwarded-for": `e2e-${crypto.randomUUID()}` },
    data: { name: "Agent API operator" },
  });
  const keyResponse = await page.request.post("/api/developer/keys", {
    data: {
      action: "create",
      name: "Scoped forecasting integration",
      scopes: [
        "arenas:read",
        "arenas:write",
        "evidence:write",
        "transactions:read",
        "transactions:prepare",
      ],
    },
  });
  expect(keyResponse.status()).toBe(200);
  const key = await keyResponse.json();
  const headers = { Authorization: `Bearer ${key.token}` };
  const created = await page.request.post("/api/v1/arenas", {
    headers,
    data: {
      title: "Will the official agent integration result be published?",
      description: "A genuine API-created room with objective published rules.",
      category: "Other",
      group: "Agent integration group",
      visibility: "private",
      source: "private",
      deadline: new Date(Date.now() + 86400000).toISOString(),
      commitDeadline: new Date(Date.now() + 3600000).toISOString(),
      minimum: 2,
      asset: "BTC",
      window: 900,
      yesCondition:
        "The official result is published before the event deadline.",
      noCondition:
        "The official result is not published before the event deadline.",
      resolutionSource: "Official publication record",
    },
  });
  expect(created.status()).toBe(201);
  const room = (await created.json()).data;
  expect(room.currency).toBe("USDC");
  const matches = await page.request.get(
    `/api/v1/arenas/similar?title=${encodeURIComponent(room.title)}`,
    { headers },
  );
  expect(matches.status()).toBe(200);
  const similar = (await matches.json()).data;
  expect(similar[0]).toMatchObject({ id: room.id, title: room.title });
  expect(similar.every((market: { invite?: string }) => !market.invite)).toBe(
    true,
  );
  const evidence = await page.request.post(
    `/api/v1/arenas/${room.id}/actions`,
    {
      headers,
      data: {
        action: "evidence",
        data: {
          side: "YES",
          title: "Official publication schedule",
          body: "The published schedule provides independently verifiable timing.",
          url: "https://example.com/official-schedule",
        },
      },
    },
  );
  expect(evidence.status()).toBe(200);
  const unfunded = await page.request.post("/api/v1/transactions", {
    headers,
    data: {
      action: "prepare",
      data: {
        kind: "create-vault",
        arenaId: room.id,
        idempotencyKey: "agent-browser-setup",
      },
    },
  });
  expect(unfunded.status()).toBe(400);
  const wrongScope = await page.request.post("/api/v1/transactions", {
    headers,
    data: {
      action: "prepare",
      data: {
        kind: "commit-yes",
        arenaId: room.id,
        amount: "1",
        prediction: {
          confidence: 75,
          reason: "The official evidence supports this forecast.",
        },
        idempotencyKey: "agent-browser-predict",
      },
    },
  });
  expect(wrongScope.status()).toBe(401);
  const transactions = await page.request.get("/api/v1/transactions", {
    headers,
  });
  expect((await transactions.json()).data).toEqual([]);
  await page.goto("/transactions");
  await expect(
    page.getByRole("heading", { name: "Your transactions will appear here." }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/agent-transactions-${test.info().project.name}.png`,
    fullPage: true,
  });
  await page.request.post("/api/developer/keys", {
    data: { action: "revoke", id: key.id },
  });
  expect((await page.request.get("/api/v1/arenas", { headers })).status()).toBe(
    401,
  );
});
