import assert from "node:assert/strict";
import test from "node:test";
import { sampleTimes } from "../src/sample";

test("preview seeks both camera angles within the shared recording", () => {
	assert.deepEqual(sampleTimes(-1), [0, 1.25]);
	assert.deepEqual(sampleTimes(12), [10, 11.25]);
	for (let tick = 0; tick <= 1000; tick++) {
		const [house, stage] = sampleTimes(tick / 100);
		assert.equal(house, tick / 100);
		assert.ok(Math.abs(stage - house - 1.25) < 1e-9);
	}
});
