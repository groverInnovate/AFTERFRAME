import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

for (const engine of [webkit, chromium]) {
	const browser = await engine.launch(
		engine === chromium ? { channel: "chrome" } : {},
	);
	try {
		const p = await browser.newPage({
			viewport: { width: 390, height: 844 },
			isMobile: true,
			hasTouch: true,
		});
		await p.goto(process.env.AF_URL || "http://localhost:5173");
		const tracks = await p.evaluate(async () => {
			const { cut, open } = await import("/src/media.ts");
			const f = await (await fetch("/stage.mp4")).blob();
			const out = await cut(f, 2.25, 10.25);
			const input = open(out);
			const tracks = [];
			for (const t of await input.getTracks())
				tracks.push({
					codec: await t.getCodec(),
					first: await t.getFirstTimestamp(),
					end: await t.computeDuration(),
				});
			input.dispose();
			return tracks;
		});
		console.log(engine.name(), tracks);
		assert.deepEqual(
			tracks.map((t) => t.codec),
			["avc", "aac"],
		);
		for (const t of tracks)
			assert.ok(Math.abs(t.first) < 0.06 && Math.abs(t.end - 8) < 0.06);
	} finally {
		await browser.close();
	}
}
