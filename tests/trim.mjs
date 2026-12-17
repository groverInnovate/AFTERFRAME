import assert from "node:assert/strict";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage();
	await p.goto("http://localhost:5173");
	const report = await p.evaluate(async () => {
		const { cut, read, CanvasSink, open } = await import("/src/media.ts");
		const file = await (await fetch("/guard.mp4")).blob();
		const out = await cut(file, 1.05, 4.95);
		const input = open(out);
		let red = 0,
			count = 0;
		for await (const { canvas } of new CanvasSink(
			await input.getPrimaryVideoTrack(),
		).canvases()) {
			red = Math.max(
				red,
				canvas.getContext("2d").getImageData(10, 10, 1, 1).data[0],
			);
			count++;
		}
		const { pcm } = await read(out);
		return {
			metadata: Object.keys(await input.getMetadataTags()),
			count,
			red,
			peak: pcm.reduce((a, v) => Math.max(a, Math.abs(v)), 0),
			seconds: await input.computeDuration(),
			bytes: out.size,
		};
	});
	console.log(report);
	assert.deepEqual(report.metadata, []);
	assert.ok(
		report.count >= 92 &&
			report.red < 10 &&
			report.peak < 0.005 &&
			Math.abs(report.seconds - 3.9) < 0.05,
	);
} finally {
	await b.close();
}
