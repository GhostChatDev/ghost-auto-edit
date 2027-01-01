// Making a phone app: the id is right the first time (it can never change later), and nothing is written over.
import { test } from "node:test";
import assert from "node:assert/strict";
import { numberOf } from "../src/lib/notices.ts";
import { configOf, idProblem, plist } from "../scripts/phone.ts";

test("phone: the app's id fits both stores", () => {
  for (const good of ["com.lampandloaf.shop", "nl.kim.lists2"]) assert.equal(idProblem(good), "", good);
  for (const bad of ["lists", "com.Lamp.shop", "com.2lamp.shop", "com.lamp-loaf.shop", "com.lamp.", "com.example.app", "com.new.app", "", undefined]) assert.notEqual(idProblem(bad), "", String(bad));
});
test("phone: the settings hold the name, the id and the built files", () => {
  assert.deepEqual(JSON.parse(configOf("com.kim.lists", "Kim's \"Lists\"")), { appId: "com.kim.lists", appName: "Kim's \"Lists\"", webDir: "dist" });
});
test("phone: iPhone gets the reason for the camera, once", () => {
  const before = "<plist version=\"1.0\">\n<dict>\n\t<key>A</key>\n\t<string>b</string>\n</dict>\n</plist>\n", once = plist(before);
  assert.match(once, /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
  assert.match(once, /<key>A<\/key>/);
  assert.equal(plist(once), once);
});
test("phone: a reminder keeps the same number, small enough for a phone", () => {
  assert.equal(numberOf("a:2026-05-04:540"), numberOf("a:2026-05-04:540"));
  assert.notEqual(numberOf("a"), numberOf("b"));
  for (const id of ["x".repeat(200), "é€", ""]) assert.ok(Number.isInteger(numberOf(id)) && Math.abs(numberOf(id)) <= 2 ** 31);
});
