import { test } from "node:test";
import assert from "node:assert/strict";
import { needsParts } from "../scripts/phone.ts";

test("a phone project made before push messages still installs the missing push part", () => {
  assert.equal(needsParts((path) => path !== "node_modules/@capacitor/push-notifications"), true);
});

test("nothing is installed again when every part is there", () => {
  const asked: string[] = [];
  assert.equal(needsParts((path) => (asked.push(path), true)), false);
  assert.ok(asked.includes("node_modules/@capacitor/push-notifications"));
  assert.ok(asked.every((path) => !path.includes("@^")), "version marks are not part of the folder name");
});
