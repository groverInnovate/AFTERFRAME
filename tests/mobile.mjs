import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const p = await browser.newPage({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
	});
	p.setDefaultTimeout(5000);
	p.on("pageerror", (e) => console.log(e.message));
	await p.goto("http://localhost:5173");
	await p.evaluate(async () => {
		await import("/src/media.ts");
		await import("/src/signal.ts");
	});
	const paths = [
		"portrait.mov",
		"rotated.mov",
		"variable.mp4",
		"android.webm",
		"long.mp4",
	].map((n) => `build/mobile/${n}`);
	await p.context().setOffline(true);
	for (const path of paths) {
		await p.locator("#host").evaluate((el) => {
			el.onchange = null;
		});
		await p.locator("#host").setInputFiles(path);
		const result = await p.evaluate(async () => {
			const { open, cut, read, CanvasSink } = await import("/src/media.ts");
			const { describeSound, find } = await import("/src/signal.ts");
			const file = document.querySelector("#host").files[0];
			const start = performance.now();
			const { pcm, duration } = await read(file);
			if (duration > 50) {
				const hit = find(
					describeSound(pcm.slice(64000, 96000)),
					describeSound(pcm),
				);
				return {
					duration,
					decision: hit.decision,
					ms: Math.round(performance.now() - start),
					tail: pcm.slice(-8000).some((v) => Math.abs(v) > 0.01),
				};
			}
			const out = await cut(file, 1, 7);
			const { pcm: excerpt } = await read(out);
			const match = find(
				describeSound(excerpt.slice(0, 45000)),
				describeSound(pcm),
			);
			const input = open(out);
			try {
				const v = await input.getPrimaryVideoTrack();
				const frame = await new CanvasSink(v).getCanvas(2);
				return {
					width: frame.canvas.width,
					height: frame.canvas.height,
					decision: match.decision,
					offset: match.offsetUs,
					duration: await input.computeDuration(),
				};
			} finally {
				input.dispose();
			}
		});
		console.log(path, result);
		if (path.endsWith("long.mp4")) {
			assert.equal(result.tail, true);
			assert.notEqual(result.decision, "candidate");
		} else {
			assert.ok(Math.abs(result.duration - 6) < 0.06);
			assert.equal(result.height > result.width, path.endsWith(".mov"));
			assert.equal(result.decision, "candidate");
			assert.ok(Math.abs(result.offset - 1000000) < 50000);
		}
	}
	await p.context().setOffline(false);
	await p.reload();
	await p.locator("#host").setInputFiles("public/house.mp4");
	await p.click("#local");

	await p.locator("#guest").setInputFiles(Array(10).fill(paths[4]));
	const start = Date.now();
	await p.click("#cancel");
	await p.locator("#guest:enabled").waitFor({ state: "attached" });
	assert.ok(Date.now() - start < 1000);
	await p.locator("#guest").setInputFiles("public/stage.mp4");
	await p.waitForSelector("#two", { timeout: 8000 });
	console.log("Batch cancellation and restart passed");
} finally {
	await browser.close();
}
