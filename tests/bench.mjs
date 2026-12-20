import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage();
	await p.goto("http://localhost:5173");
	const result = await p.evaluate(async () => {
		const { read } = await import("/src/media.ts");
		const { describeSound, find } = await import("/src/signal.ts");
		const load = async (name) =>
			(await read(await (await fetch(`/${name}.mp4`)).blob())).pcm;
		const house = await load("house"),
			guest = await load("stage");
		const q = house.slice(8000, 72000);
		function loudness(x) {
			return Array.from({ length: Math.floor(x.length / 80) }, (_, i) =>
				x.subarray(i * 80, i * 80 + 80).reduce((s, v) => s + Math.abs(v), 0),
			);
		}
		const a = loudness(q),
			b = loudness(guest);
		const scores = b
			.slice(a.length - 1)
			.map(
				(_, i) =>
					a.reduce((s, v, j) => s + v * b[i + j], 0) /
					Math.hypot(...b.slice(i, i + a.length)),
			);
		const d = describeSound(q);
		const now = performance.now();
		const match = find(d, describeSound(guest));
		const elapsed = performance.now() - now;
		const negative = find(d, describeSound(guest.slice().reverse())).decision;
		const drift = find(
			d,
			describeSound(guest.map((_, i) => guest[Math.floor(i * 0.98)])),
		).decision;
		return {
			...match,
			negative,
			drift,
			elapsed,
			loudnessMs: scores.indexOf(Math.max(...scores)) * 10 - 2250,
			timeMs: -1250,
		};
	});
	const { peaks, ...data } = result;
	console.log(data);
	mkdirSync("test-results", { recursive: true });
	writeFileSync(
		"test-results/peaks.svg",
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 150"><rect width="100%" height="100%" fill="#101113"/><text x="12" y="20" fill="white">Offset correlation • 10 ms per step</text><polyline fill="none" stroke="#ffb561" points="${peaks.map((v, i) => `${i},${130 - 100 * v}`).join(" ")}"/></svg>`,
	);
	assert.equal(result.decision, "candidate");
	assert.ok(Math.abs(result.offsetUs - 2250000) <= 50000);
	assert.equal(result.negative, "insufficient");
	assert.notEqual(result.drift, "candidate");
} finally {
	await b.close();
}
