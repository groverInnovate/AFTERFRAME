import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pair } from "./pair.mjs";

const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage({
		viewport: { width: 390, height: 844 },
		reducedMotion: "reduce",
	});
	await p.goto(process.env.AF_URL || "http://localhost:4173");
	await pair(p, "fixtures/garba-");
	await p.waitForFunction(
		() =>
			document.querySelectorAll("video").length === 2 &&
			[...document.querySelectorAll("video")].every(
				(v) => v.readyState >= 3 && !v.seeking,
			),
	);
	await p.waitForSelector("#play");
	await p.click("#play");
	await p.waitForFunction(
		() => document.querySelector("#play").textContent === "Pause",
	);
	const stats = await p.evaluate(async () => {
		const [v, w] = document.querySelectorAll("video");
		const data = [];
		for (let i = 0; i < 10; i++) {
			await new Promise((r) => setTimeout(r, 150));
			const start = performance.now();
			document.querySelector(i % 2 ? "#one" : "#two").click();
			await new Promise((r) =>
				requestAnimationFrame(() => requestAnimationFrame(r)),
			);
			if (v.paused || w.paused || v.muted || !w.muted)
				throw Error("Clock interrupted");
			data.push([
				performance.now() - start,
				Math.abs(w.currentTime - v.currentTime - 1.25) * 1000,
			]);
		}
		return data;
	});
	const max = Math.max(...stats.map((x) => x[0])),
		drift = Math.max(...stats.map((x) => x[1]));
	console.log(b.version(), { max, drift });
	assert.ok(max <= 250 && drift <= 100);
} finally {
	await b.close();
}
