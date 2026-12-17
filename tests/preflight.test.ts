import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("experiment frozen", () =>
	assert.match(readFileSync("docs/validation.md", "utf8"), /30%/));
