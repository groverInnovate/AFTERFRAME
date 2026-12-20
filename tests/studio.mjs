import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pair } from "./pair.mjs";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const p = await browser.newPage({
		viewport: { width: 390, height: 844 },
		reducedMotion: "reduce",
	});
	p.setDefaultTimeout(12000);
	const errors = [];
	p.on("pageerror", (e) => errors.push(e.message));
	await p.goto(process.env.AF_URL || "http://localhost:5173");
	await pair(p, "fixtures/garba-");
	await p.check("#ownEdit");
	await p.waitForSelector("#recover");
	await p.context().setOffline(true);
	await p.click("#recover");
	await p.waitForSelector("#saveFilm:enabled");
	await p.waitForFunction(
		() => document.querySelector("video").readyState >= 2,
	);
	await p.waitForFunction(() => !document.querySelector("video").seeking);
	await p.screenshot({ path: "test-results/studio.jpg", fullPage: true });
	const sample = p.waitForEvent("download");
	await p.click("#saveFilm");
	await (await sample).saveAs("test-results/recovered-sample.mp4");
	assert.equal(await p.locator(".shot").count(), 3);
	await p.click("#before");
	await p.waitForFunction(() => {
		const t = document.querySelector("video").currentTime;
		return t >= 3.5 && t < 6;
	});
	await p.click("#after");
	await p.click("#memory summary");
	await p.fill("#findCue", "When was the camera blocked?");
	assert.equal(await p.locator("#cueResults button").count(), 1);
	await p.click("#cueResults button");
	await p.fill("#cueText", "family reaction");
	await p.click("#remember");
	await p.fill("#findCue", "Who captured my family reaction?");
	assert.match(await p.locator("#cueResults").innerText(), /family reaction/);
	await p.locator(".shot select").nth(1).selectOption("0");
	assert.equal(await p.locator(".shot").count(), 1);
	assert.ok(await p.isDisabled("#saveFilm"));
	await p.click(".studio details:first-of-type summary");
	await p.click("#undoEdit");
	assert.equal(await p.locator(".shot").count(), 3);
	await p.click("#redoEdit");
	assert.equal(await p.locator(".shot").count(), 1);
	await p.click("#undoEdit");
	await p.click("#loopCut");
	assert.equal(
		await p.locator("#loopCut").getAttribute("aria-pressed"),
		"true",
	);
	await p.selectOption("#format", "Portrait · 720p");
	await p.check("#crop");
	await p.selectOption("#mic", "1");
	await p.fill("#trimStart", "1");
	await p.fill("#trimEnd", "7");
	await p.click("#rebuild");
	await p.waitForSelector("#saveFilm:enabled");
	assert.match(
		await p.locator(".editStatus").innerText(),
		/6.00 s · Sound from Angle 2/,
	);
	await p.waitForFunction(
		() =>
			document.querySelector("video").videoWidth === 720 &&
			document.querySelector("video").videoHeight === 1280,
	);
	assert.ok(await p.locator("video").evaluate((v) => v.loop));
	await p.screenshot({ path: "test-results/portrait.jpg" });
	const download = p.waitForEvent("download");
	await p.click("#saveFilm");
	assert.equal((await download).suggestedFilename(), "AFTERFRAME.mp4");
	await p.click("#leave");
	await p.waitForSelector("#two:enabled");
	await p.context().setOffline(false);
	await p.setViewportSize({ width: 1360, height: 850 });
	await p.check("#ownEdit");
	await p.click("#recover");
	await p.waitForSelector("#saveFilm:enabled");
	await p.waitForFunction(
		() =>
			document.querySelector("video").readyState >= 3 &&
			!document.querySelector("video").seeking,
	);
	await p.screenshot({ path: "test-results/studio-desktop.jpg" });
	await p.selectOption("#format", "Landscape · 1080p");
	await p.click("#rebuild");
	await p.waitForSelector("#saveFilm:enabled", { timeout: 30000 });
	await p.waitForFunction(
		() =>
			document.querySelector("video").videoWidth === 1920 &&
			document.querySelector("video").videoHeight === 1080,
	);
	assert.deepEqual(errors, []);
	console.log(
		"Offline recovery, comparison, cue search, lock, undo, audio override, trim and export passed.",
	);
} finally {
	await browser.close();
}
