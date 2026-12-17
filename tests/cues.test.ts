import assert from "node:assert/strict";
import test from "node:test";
import { matchesCue } from "../src/cues";

test("search concrete signals and explicit private notes without guessing identities", () => {
	assert.ok(
		matchesCue("When was the camera blocked?", "Original possible obstruction"),
	);
	assert.ok(
		matchesCue("Who captured my parents’ reaction?", "Stage parents reaction"),
	);
	assert.ok(
		!matchesCue(
			"Who captured my parents’ reaction?",
			"Stage audience reaction",
		),
	);
	assert.ok(matchesCue("भीड़", "भीड़ की आवाज़"));
	assert.ok(!matchesCue("who?", "Stage"));
});
