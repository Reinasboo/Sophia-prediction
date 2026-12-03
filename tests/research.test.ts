import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-research-"));
const { parseResearch, runResearch } = await import("../lib/research");
const { readState, mutate } = await import("../lib/store");
const response = () => ({
  status: "completed",
  output: [
    { type: "web_search_call", status: "completed" },
    {
      type: "message",
      content: [
        {
          type: "output_text",
          text: "Published evidence supports the claim. SOURCE",
          annotations: [
            {
              type: "url_citation",
              start_index: 38,
              end_index: 44,
              url: "https://example.com/official",
              title: "Original publication",
            },
          ],
        },
      ],
    },
  ],
});
test("research requires completed web search and valid inline source citations", () => {
  const parsed = parseResearch(response());
  assert.equal(parsed.citations.length, 1);
  assert.equal(parsed.citations[0].url, "https://example.com/official");
  const invalid = response();
  invalid.output[1].content![0].annotations![0].url = "javascript:alert(1)";
  assert.throws(() => parseResearch(invalid), /citations/);
  assert.throws(() => parseResearch({ status: "incomplete", output: [] }));
  const unsearched = response();
  unsearched.output.shift();
  assert.throws(() => parseResearch(unsearched), /web search/);
});
test("research transmits only consented question metadata and never modifies sealed originals", async () => {
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(() => runResearch("reader", "none"), /not configured/);
  process.env.OPENAI_API_KEY = "test-only-research-key";
  const s = await readState(),
    arena = s.arenas[0];
  await mutate((s) => {
    s.arenas[0].members.push("reader");
  });
  const before = JSON.stringify((await readState()).predictions);
  const report = await runResearch("reader", arena.id, async (input, init) => {
    assert.equal(String(input), "https://api.openai.com/v1/responses");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false);
    assert.equal(body.tools[0].type, "web_search");
    const prompt = JSON.parse(body.input);
    assert.equal(prompt.question, arena.title);
    assert.ok(!("predictions" in prompt));
    assert.ok(!("invite" in prompt));
    assert.ok(!("members" in prompt));
    return Response.json(response());
  });
  assert.equal(report.citations.length, 1);
  assert.equal(JSON.stringify((await readState()).predictions), before);
  await assert.rejects(
    () =>
      runResearch("stranger", arena.id, async () => {
        throw Error("Must not call provider");
      }),
    /Join/,
  );
  const count = (await readState()).researchReports!.length;
  await assert.rejects(
    () =>
      runResearch("reader", arena.id, async () =>
        Response.json({ error: "unavailable" }, { status: 429 }),
      ),
    /429/,
  );
  assert.equal((await readState()).researchReports!.length, count);
});
