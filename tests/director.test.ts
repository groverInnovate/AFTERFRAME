import assert from "node:assert/strict";
import test from "node:test";
import { audioQuality, picture, plan, quality } from "../src/director";

test("plans an unobstructed middle with legal holds and no camera gaps", () => {
	const scores = Array.from({ length: 16 }, (_, i) => [
		i >= 6 && i < 10 ? -2 : 0,
		i >= 4 && i < 12 ? 0 : -Infinity,
	]);
	assert.deepEqual(plan(scores, 3), [
		{ from: 0, to: 6, camera: 0 },
		{ from: 6, to: 10, camera: 1 },
		{ from: 10, to: 16, camera: 0 },
	]);
	assert.deepEqual(
		plan(
			scores,
			3,
			new Map([
				[6, 0],
				[7, 0],
				[8, 0],
				[9, 0],
			]),
		),
		[{ from: 0, to: 16, camera: 0 }],
	);
	assert.throws(() => plan(scores, 3, new Map([[1, 1]])));
	assert.equal(
		plan(
			Array.from({ length: 20 }, () => [1, 1]),
			3,
		).length,
		1,
	);
});
test("low detail darkness and clipped microphones score below a clear take", () => {
	const frame = new Uint8ClampedArray(64 * 40 * 4);
	const dark = picture(frame, 64);
	for (let i = 0; i < frame.length; i++)
		frame[i] = 50 + (Math.floor(i / 4) % 4) * 40;
	const clear = picture(frame, 64);
	assert.ok(quality(clear, 0) > quality(dark, 0));
	const sound = Float32Array.from(
		{ length: 8000 },
		(_, i) => 0.15 * Math.sin(i * 0.2),
	);
	assert.ok(
		audioQuality(sound).score >
			audioQuality(sound.map((x) => Math.sign(x))).score,
	);
});
