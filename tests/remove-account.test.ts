// Deleting an account that has photos: what the person is told when it fails part way.
import assert from "node:assert/strict";
import { test } from "node:test";
import { removeWithPhotos } from "../src/online/remove.ts";
import { sayWhy } from "../src/online/words.ts";

const fail = async () => { throw new Error("offline"); };
const batches = (...all: string[][]) => async () => all.shift() ?? [];

test("account: every photo goes, then the account", async () => {
  const done: string[] = [];
  await removeWithPhotos(batches(["a"], ["b"]), async (n) => void done.push(...n), async () => void done.push("account"));
  assert.deepEqual(done, ["a", "b", "account"]);
});

test("account: a failure after photos started going says so", async () => {
  await assert.rejects(removeWithPhotos(batches(["a"]), fail, async () => {}), { message: "half_deleted" });
  await assert.rejects(removeWithPhotos(batches(["a"]), async () => {}, fail), { message: "half_deleted" });
  assert.match(sayWhy("half_deleted"), /still here.*photos may already be deleted/);
});

test("account: with no photos, a failure keeps its own reason", async () => {
  await assert.rejects(removeWithPhotos(batches(), async () => {}, fail), { message: "offline" });
});
