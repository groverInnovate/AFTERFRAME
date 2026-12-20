import assert from "node:assert/strict";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	for (const [width, height] of [
		[390, 844],
		[1440, 900],
		[320, 700],
	]) {
		const p = await b.newPage({ viewport: { width, height } });
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		p.setDefaultTimeout(11000);
		await p.goto(process.env.AF_URL || "http://localhost:5189");
		const snap = async (tag) => {
			await p.screenshot({
				animations: "disabled",
				path: `test-results/${tag}${width}.jpg`,
			});
			assert.ok(
				await p.evaluate(() => document.body.scrollWidth <= innerWidth),
			);
		};
		await p.waitForLoadState("networkidle");
		await snap("start");
		await p.locator("#host").setInputFiles("public/house.mp4");
		await p.waitForSelector(".processing");
		await snap("read");
		await p.waitForSelector("#left");
		await p.locator("#left").press("ArrowRight");
		await p.waitForFunction(
			() => document.querySelector("video").readyState >= 2,
		);
		await p.click("#zoom");
		assert.ok(
			await p
				.locator(".zoomStrip")
				.evaluate((el) => el.scrollWidth > el.clientWidth),
		);
		await p.click("#repeat");
		await p.waitForFunction(() => !document.querySelector("video").paused);
		await p.click("#repeat");
		await p.waitForFunction(() => document.querySelector("video").paused);
		assert.equal(await p.getAttribute("#repeat", "aria-pressed"), "false");
		await snap("trim");
		await p.click("#invite");
		await p.waitForSelector("#createFilm");
		await snap("invite");

		assert.deepEqual(errors, []);
		await p.close();
	}
} finally {
	await b.close();
}
