import assert from "node:assert/strict";
import test from "node:test";
import { DENY_ALL_PERMISSIONS, QUICK_ACTIONS_CONFIG } from "../src/opencode/config.ts";

test("quick actions deny every tool and disable sharing", () => {
  assert.equal(QUICK_ACTIONS_CONFIG.share, "disabled");
  assert.equal(QUICK_ACTIONS_CONFIG.agent["raycast-quick-action"].permission["*"], "deny");
  assert.deepEqual(DENY_ALL_PERMISSIONS, [{ permission: "*", pattern: "*", action: "deny" }]);
});
