import assert from "node:assert/strict";
import { test } from "node:test";
import { bytes, experiment } from "../src/guide/experiment";

test("The technical walkthrough measures the shared moment and refuses two decoys", () => {
	const pass = experiment("shared");
	assert.equal(bytes.length, 794 * 56);
	assert.equal(pass.hit.decision, "candidate");
	assert.equal(pass.frame, 125);
	assert.ok(pass.check?.reliable);
	assert.ok(pass.score(125) > pass.score(0) + 0.4);
	assert.equal(experiment("repeated").hit.decision, "ambiguous");
	assert.equal(experiment("different").hit.decision, "insufficient");
});
