import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { apiError } from "../lib/api-error";
test("database errors do not expose connection internals to users", () => {
  const error = Object.assign(Error("sensitive connection detail"), {
    code: "XX000",
  });
  assert.equal(
    apiError(error),
    "We’re having trouble connecting. Please try again shortly.",
  );
  const input = z
    .object({ title: z.string().min(12) })
    .safeParse({ title: "x" });
  if (!input.success) {
    assert.match(apiError(input.error), /^Question:/);
    assert.ok(!apiError(input.error).includes('"path"'));
  }
  assert.equal(
    apiError(Error("This invitation has expired.")),
    "This invitation has expired.",
  );
  assert.equal(
    apiError(
      Error(
        "RPC request failed at https://rpc.example/?api-key=private-fixture",
      ),
    ),
    "We couldn’t complete that request. Please try again.",
  );
});
