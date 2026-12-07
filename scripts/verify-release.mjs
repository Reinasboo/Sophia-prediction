import { writeFileSync, mkdirSync } from "node:fs";
const origin = process.env.APP_URL || "https://www.sophiax402.dev";
const report = { checkedAt: new Date().toISOString(), origin, checks: {} };
async function json(path, options = {}) {
  const response = await fetch(origin + path, { ...options, signal: AbortSignal.timeout(25000) });
  return { status: response.status, body: await response.json() };
}
const health = await json("/api/health");
report.checks.health = { status: health.status, storage: health.body.storage, currency: health.body.services?.currency, cluster: health.body.cluster };
const states = await Promise.all(Array.from({ length: 8 }, () => json("/api/state")));
report.checks.workspace = {
  statuses: states.map((r) => r.status),
  pointsOmitted: states.every((r) => r.body.profiles?.every((p) => !("points" in p))),
  privateFundingOmitted: states.every((r) => !("verifiedFunding" in r.body)),
  privateTransactionJournalOmitted: states.every((r) => !("transactionIntents" in r.body)),
  examplesExcluded: states.every((r) => r.body.arenas?.every((a) => !a.sample) && r.body.profiles?.every((p) => !p.sample)),
};
for (const path of ["/", "/brand", "/brand/social/sophia-open-graph.png", "/favicon.ico"]) {
  const r = await fetch(origin + path, { signal: AbortSignal.timeout(25000) });
  report.checks[path] = { status: r.status, type: r.headers.get("content-type") }; await r.arrayBuffer();
}
report.checks.invalidInvitation = (await json("/api/invitations?code=invalid")).status;
const specification = await json("/api/v1/openapi.json");
report.checks.agents = {
  status: specification.status,
  schema: specification.body.openapi,
  transactionCommand: specification.body.paths?.["/transactions"]?.post?.operationId,
  relationshipSchema: !!specification.body.components?.schemas?.Relationship,
  deskCommandSchema: !!specification.body.components?.schemas?.DeskCommand,
  deskPath: !!specification.body.paths?.["/desk"]?.post,
  portfolioPath: !!specification.body.paths?.["/portfolio"]?.get,
  acceptancePath: !!specification.body.paths?.["/acceptance"]?.get,
  combinationOperators: specification.body.components?.schemas?.Arena?.properties?.correlation?.properties?.operator?.enum,
  unauthenticatedTransactions: (await json("/api/v1/transactions")).status,
  unauthenticatedDesk: (await json("/api/v1/desk?rootId=invalid")).status,
  unauthenticatedPortfolio: (await json("/api/v1/portfolio?rootId=invalid")).status,
  unauthenticatedAcceptance: (await json("/api/v1/acceptance?arenaId=invalid")).status,
};
report.checks.agentGuide = (await fetch(origin + "/llms.txt", { signal: AbortSignal.timeout(25000) })).status;
report.checks.telegramRejectsUnsigned = (await json("/api/platform/telegram/webhook", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status;
report.checks.discordRejectsUnsigned = (await json("/api/platform/discord/interactions", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status;
report.financialAcceptance = "Pending an explicitly approved funded wallet lifecycle; no transaction was sent by this verifier.";
mkdirSync(".data", { recursive: true });
writeFileSync(".data/deployment-verification.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (health.status !== 200 || health.body.services?.currency !== "USDC" || states.some((s) => s.status !== 200) || !report.checks.workspace.pointsOmitted || !report.checks.workspace.privateFundingOmitted || report.checks.invalidInvitation !== 404 || report.checks.telegramRejectsUnsigned !== 401 || report.checks.discordRejectsUnsigned !== 401)
  process.exitCode = 1;
if (!report.checks.workspace.privateTransactionJournalOmitted || !report.checks.workspace.examplesExcluded || report.checks.agents.status !== 200 || !report.checks.agents.transactionCommand || !report.checks.agents.relationshipSchema || !report.checks.agents.deskCommandSchema || !report.checks.agents.deskPath || !report.checks.agents.portfolioPath || !report.checks.agents.acceptancePath || !report.checks.agents.combinationOperators?.includes("ANY") || [report.checks.agents.unauthenticatedTransactions, report.checks.agents.unauthenticatedDesk, report.checks.agents.unauthenticatedPortfolio, report.checks.agents.unauthenticatedAcceptance].some((status) => status !== 401) || report.checks.agentGuide !== 200 || ["/", "/brand", "/brand/social/sophia-open-graph.png", "/favicon.ico"].some((path) => report.checks[path].status !== 200))
  process.exitCode = 1;
