import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch();
const url = process.env.AF_URL || "http://localhost:5173";
try {
	for (const width of [1440, 390, 320]) {
		const p = await browser.newPage({
			viewport: { width, height: width === 320 ? 700 : 844 },
			hasTouch: width < 500,
			reducedMotion: width === 1440 ? "no-preference" : "reduce",
		});
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		p.setDefaultTimeout(11000);
		await p.goto(url);
		if (
			await p
				.locator("video")
				.first()
				.evaluate((v) => v.paused)
		)
			await p.locator("#listen").click();
		await p.waitForSelector('[aria-label="Pause sample audio"]');
		await p.click("#mute");
		await p.locator("#position").press("ArrowRight");
		await p.locator("#tech").focus();
		await p.keyboard.press("Enter");
		await p.click(".node:nth-child(3)");
		assert.match(await p.innerText(".caption"), /DynamoDB/);
		await p.click("#signal");
		await p.waitForSelector("#replay:enabled");
		await p.waitForSelector("#shift:visible");
		await p.waitForFunction(
			() => document.getElementById("shift").value === "1.25",
		);
		assert.match(await p.innerText(".readings"), /Correlation\s+0\.[7-9]/);
		await p.locator("#shift").press("End");
		assert.match(await p.innerText(".readings"), /2\.25/);
		await p.locator("#shift").press("Home");
		assert.doesNotMatch(
			await p.innerText(".readings"),
			/Correlation\s+0\.[7-9]/,
		);
		await p.click(".phases button:nth-child(2)");
		await p.screenshot({ path: `test-results/frequency-${width}.jpg` });
		await p.click("#replay");
		await p.keyboard.press("Escape");
		assert.equal(await p.evaluate(() => document.activeElement.id), "tech");
		await p.click("#clear");
		await p.waitForFunction(
			() => document.querySelector("#split").value === "0",
		);
		await p.click("#resetFrame");
		await p.waitForFunction(
			() => document.querySelector("#split").value === "46",
		);
		await p.click("#speed");
		await p.click("#audioSource");
		assert.ok(
			await p.evaluate(() => {
				const [a, b] = document.querySelectorAll("video");
				return a.muted && !b.muted && b.playbackRate === 0.5;
			}),
		);
		if (width === 1440) await p.click("#explain");
		await p.click("#sync");
		await p.waitForSelector(".linked:visible");
		await p.waitForFunction(
			() => document.querySelector("#linkedPlay").textContent === "Pause both",
		);
		await p.click("#linkedPlay");
		await p.waitForFunction(() =>
			[...document.querySelectorAll("video")].every((v) => v.paused),
		);
		await p.click("#linkedSound");
		assert.ok(
			await p.evaluate(() =>
				[...document.querySelectorAll("video")].every((v) => v.muted),
			),
		);
		await p.click("#linkedPlay");
		await p.waitForFunction(() =>
			[...document.querySelectorAll("video")].every((v) => !v.paused),
		);
		await p.click("#report summary");
		assert.match(await p.innerText("#report"), /1\.250 s/);
		await p.screenshot({ path: `test-results/sync-${width}.jpg` });
		await p.click("#inspect");
		await p.click("#signal");
		await p.waitForSelector("#replay:enabled");
		await p.click("#watch");
		await p.waitForSelector("#two:enabled");
		assert.equal(
			await p.evaluate(() => document.querySelectorAll("dialog").length),
			0,
		);
		assert.deepEqual(errors, []);
		await p.close();
	}
	const p = await browser.newPage();
	await p.route("**/garba-stage.mp4", (r) => r.abort());
	await p.goto(url);
	await p.click("#tech");
	await p.click("#signal");
	await p.getByText("Try again", { exact: true }).waitFor();
	await p.unroute("**/garba-stage.mp4");
	await p.click("#replay");
	await p.waitForSelector(".phases button:enabled");
	console.log(
		"Verified audio controls, live correlation, touch, replay, recovery, failed media and retry",
	);
} finally {
	await browser.close();
}
