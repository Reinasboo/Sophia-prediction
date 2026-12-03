import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { invitationCode, invitationUrl } from "../lib/invitation-links";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-invite-"));
const { mutate } = await import("../lib/store");
const { act } = await import("../lib/services");
const { invitationPreview } = await import("../lib/invitations");
test("canonical invitation paths and legacy links preserve the same opaque token", () => {
  const code = "a".repeat(36);
  assert.equal(invitationCode(`/invite/${code}`, ""), code);
  assert.equal(invitationCode("/", `?invite=${code}`), code);
  assert.equal(
    invitationUrl("https://sophia.example", code),
    `https://sophia.example/invite/${code}`,
  );
  assert.equal(invitationCode("/arena/one", ""), null);
});
test("invitation previews grant no membership or private forecast access and respect expiry, rotation and use limits", async () => {
  await mutate((s) => {
    for (const id of ["invite-owner", "invite-member"])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        points: 1000,
        joined: new Date().toISOString(),
      });
  });
  const room = (await act("invite-owner", "create", {
    title: "Will the official invitation test event resolve YES?",
    description:
      "A private room whose link can be previewed before account creation.",
    category: "Other",
    group: "Invitation circle",
    visibility: "private",
    source: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official event record confirms the exact condition.",
    noCondition: "The official event record does not confirm the condition.",
    resolutionSource: "Official published event record",
  })) as { id: string; invite: string };
  const preview = await invitationPreview(room.invite);
  assert.ok(preview && !preview.unavailable);
  assert.ok(!("invite" in preview));
  assert.ok(!("members" in preview));
  assert.ok(!("predictions" in preview));
  assert.equal(preview.memberCount, 1);
  const link = (await act("invite-owner", "invitation-rotate", {
    arenaId: room.id,
    hours: 1,
    maxUses: 1,
  })) as { invite: string };
  assert.equal(await invitationPreview(room.invite), null);
  await act("invite-member", "join-invite", { code: link.invite });
  assert.deepEqual(await invitationPreview(link.invite), { unavailable: true });
  const member = await invitationPreview(link.invite, "invite-member");
  assert.ok(member && !member.unavailable && member.isMember);
  assert.equal(await invitationPreview("not-a-valid-token"), null);
});
