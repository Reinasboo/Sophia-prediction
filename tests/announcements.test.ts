import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-outbox-"));
process.env.TELEGRAM_BOT_TOKEN = "test-only-bot";
const { mutate, readState } = await import("../lib/store");
const { act, publicState, addActivity } = await import("../lib/services");
const {
  prepareGroupLink,
  bindGroupLink,
  approveGroupLink,
  listGroupLinks,
  disconnectGroup,
} = await import("../lib/group-links");
const { dispatchAnnouncements } = await import("../lib/announcements");
test("two-sided group linking and explicit room sharing protect private data and durable deliveries", async () => {
  await mutate((s) => {
    for (const id of ["owner", "outsider"])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        joined: new Date().toISOString(),
        points: 1000,
      });
  });
  const group = (await act("owner", "group-create", {
    name: "Verified circle",
    description: "An independently managed group",
  })) as { id: string; ownerId: string };
  assert.equal(group.ownerId, "owner");
  await assert.rejects(() =>
    prepareGroupLink("outsider", group.id, "telegram"),
  );
  const code = await prepareGroupLink("owner", group.id, "telegram");
  const pending = (await listGroupLinks("owner", group.id)).requests[0];
  await assert.rejects(() => approveGroupLink("owner", pending.id));
  await bindGroupLink(code.code, "telegram", {
    externalId: "-100123",
    channelId: "-100123",
    name: "Actual verified chat",
  });
  await assert.rejects(() =>
    bindGroupLink(code.code, "telegram", {
      externalId: "-100456",
      channelId: "-100456",
      name: "Replacement chat",
    }),
  );
  await assert.rejects(() => approveGroupLink("outsider", pending.id));
  const connection = await approveGroupLink("owner", pending.id);
  const room = (await act("owner", "create", {
    title: "Will this private test event resolve YES?",
    description: "An objective test with an official published outcome.",
    category: "Other",
    group: "Verified circle",
    visibility: "private",
    source: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 10800000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official record confirms the event.",
    noCondition: "The official record disproves the event.",
    resolutionSource: "Published official record",
  })) as { id: string };
  assert.equal((await readState()).announcements?.length || 0, 0);
  await assert.rejects(() =>
    act("outsider", "arena-announcements", {
      arenaId: room.id,
      groupId: group.id,
    }),
  );
  await act("owner", "arena-announcements", {
    arenaId: room.id,
    groupId: group.id,
  });
  await act("owner", "arena-announcements", {
    arenaId: room.id,
    groupId: group.id,
  });
  let s = await readState();
  assert.equal(s.announcements!.length, 1);
  const visible = await publicState("outsider");
  assert.ok(!("platformGroups" in visible));
  assert.ok(!("groupLinkRequests" in visible));
  assert.ok(!("announcements" in visible));
  let calls = 0;
  const sent = await dispatchAnnouncements(async (url, init) => {
    calls++;
    assert.match(url, /telegram.org/);
    assert.match(String(init.body), /Sophia/);
    return Response.json({ ok: true, result: { message_id: 42 } });
  });
  assert.equal(calls, 1);
  assert.equal(sent[0].status, "SENT");
  assert.equal((await readState()).announcements![0].messageId, "42");
  await dispatchAnnouncements(async () => {
    throw Error("A sent job must not repeat");
  });
  const event = () =>
    mutate((s) =>
      addActivity(
        s,
        "owner",
        "resolution",
        "resolved the test event YES",
        room.id,
      ),
    );
  await event();
  await dispatchAnnouncements(async () => {
    throw Error("Network interrupted after send");
  });
  assert.equal((await readState()).announcements![1].status, "UNKNOWN");
  await event();
  await dispatchAnnouncements(async () =>
    Response.json({ parameters: { retry_after: 2 } }, { status: 429 }),
  );
  s = await readState();
  assert.equal(s.announcements![2].status, "PENDING");
  assert.ok(s.announcements![2].nextAttempt > Date.now());
  await act("owner", "arena-announcements", { arenaId: room.id, groupId: "" });
  await mutate((s) => {
    s.announcements![2].nextAttempt = 0;
  });
  await dispatchAnnouncements(async () => {
    throw Error("Disabled rooms must not dispatch");
  });
  assert.equal((await readState()).announcements![2].status, "FAILED");
  await disconnectGroup("owner", connection.id);
  assert.equal((await listGroupLinks("owner", group.id)).connections.length, 0);
});

test("deadline reminders are scheduled once per window and expire without late delivery", async () => {
  const { enqueueDueReminders } = await import("../lib/announcements");
  await mutate((s) => {
    const arena = s.arenas.find((a) => !a.sample)!;
    arena.announcementGroupId = "reminder-group";
    arena.announcementConnectionIds = ["reminder-connection"];
    arena.commitDeadline = new Date(Date.now() + 600000).toISOString();
    s.platformGroups!.push({
      id: "reminder-connection",
      groupId: "reminder-group",
      platform: "telegram",
      externalId: "-100789",
      channelId: "-100789",
      name: "Reminder destination",
      created: new Date().toISOString(),
    });
    enqueueDueReminders(s);
    enqueueDueReminders(s);
  });
  const reminders = (await readState()).announcements!.filter((j) =>
    j.eventId.startsWith("reminder:"),
  );
  assert.equal(reminders.length, 1);
  await mutate((s) => {
    s.arenas.find((a) => a.id === reminders[0].arenaId)!.commitDeadline =
      new Date(Date.now() - 1000).toISOString();
  });
  await dispatchAnnouncements(async () => {
    throw Error("An expired reminder must not send");
  });
  assert.equal(
    (await readState()).announcements!.find((j) => j.id === reminders[0].id)!
      .status,
    "FAILED",
  );
});
