import assert from "node:assert/strict";
import test from "node:test";
import { describeSound, find, verifyAlignment } from "../src/signal";

const tone = Float32Array.from(
	{ length: 32000 },
	(_, i) =>
		0.22 *
		Math.sin(
			i *
				(0.2 +
					(Math.floor(i / 1400) % 7) * 0.12 +
					Math.floor(i / 3300) * 0.017),
		),
);
const q = describeSound(tone);
test("offset in microseconds with gain change", () => {
	const guest = new Float32Array(45000);
	guest.set(
		tone.map((x) => x * 0.5),
		10000,
	);
	assert.equal(find(q, describeSound(guest)).offsetUs, 1250000);
});
test("silence and replay abstain", () => {
	assert.throws(() => describeSound(new Float32Array(24000)));
	const repeated = new Float32Array(64000);
	repeated.set(tone);
	repeated.set(tone, 32000);
	assert.equal(find(q, describeSound(repeated)).decision, "ambiguous");
});

test("partial coverage preserves negative offset", () => {
	const partial = find(q, describeSound(tone.slice(8000)));
	assert.equal(partial.offsetUs, -1000000);
	assert.equal(partial.decision, "candidate");
});
test("rejects hard clipping and steady tones", () => {
	assert.throws(() => describeSound(new Float32Array(32000).fill(1)));
	const steady = describeSound(
		tone.map((_, i) => 0.2 * Math.sin((i * Math.PI) / 4)),
	);
	assert.equal(find(steady, steady).decision, "insufficient");
});

test("distinct acoustic changes survive independent microphone interference", () => {
	let state = 41;
	function channel() {
		return Float32Array.from(tone, (v) => {
			state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
			return v * 0.25 + 0.2 * (state / 4294967296 - 0.5);
		});
	}
	const a = describeSound(channel()),
		b = describeSound(channel());
	const result = find(a, b);
	assert.equal(result.decision, "candidate");
	assert.ok(Math.abs(result.offsetUs) <= 30000);
});

test("noisy three-second anchor recovers the delayed guest with adjacent context", () => {
	let state = 2;
	function noise() {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return 0.28 * (state / 4294967296 - 0.5);
	}
	const x = tone.slice(0, 24000);
	const a = describeSound(x.map((v) => v * 0.22 + noise()));
	const guest = Float32Array.from(
		{ length: 40000 },
		(_, i) => (x[i - 8000] ?? 0) * 0.22 + noise(),
	);
	const result = find(a, describeSound(guest));
	assert.equal(result.method, "extended-onsets");
	assert.equal(result.decision, "candidate");
	assert.ok(Math.abs(result.offsetUs - 1000000) <= 30000);
	const replay = new Float32Array(80000);
	replay.set(guest);
	replay.set(guest, 40000);
	assert.notEqual(find(a, describeSound(replay)).decision, "candidate");
});

test("a proposed shot must agree at multiple times on the actual audio", () => {
	const same = verifyAlignment(tone, tone);
	assert.ok(same.reliable && same.anchors >= 3);
	assert.equal(same.driftMs, 0);
	const late = new Float32Array(tone.length);
	late.set(tone.subarray(0, tone.length - 800), 800);
	assert.equal(verifyAlignment(tone, late).reliable, false);
	const jump = tone.slice();
	jump.set(tone.subarray(15000, 31000), 16000);
	assert.equal(verifyAlignment(tone, jump).reliable, false);
});
