import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file: string) => readFileSync(file, "utf8");

test("PLAN.md and ONLINE.md say that bookings are made by the owner, not by customers", () => {
  for (const file of ["PLAN.md", "ONLINE.md"]) assert.match(read(file), /bookings are made by the owner\b[^\n]*(not by customers|customers can't book)/i, file);
});

test("ONLINE.md says an iPhone website must first be added to the Home Screen", () => {
  assert.match(read("ONLINE.md"), /iPhone[^\n]*Add to Home Screen/);
});
