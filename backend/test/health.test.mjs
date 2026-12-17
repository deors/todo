import assert from "node:assert/strict";
import test from "node:test";
import { handle } from "../dist/index.js";

test("GET /health reports readiness", async () => {
  const response = handle(new Request("https://localhost/health"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});
