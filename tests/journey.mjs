import assert from "node:assert/strict";
import { chromium } from "playwright";

const b = await chromium.launch();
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
			await p.screenshot({ path: `test-results/${tag}${width}.jpg` });
			assert.ok(
				await p.evaluate(() => document.body.scrollWidth <= innerWidth),
			);
		};
		await p.click("#demo");
		await p.waitForSelector("#recover");
		await p.waitForFunction(
			() => document.querySelector("#play").textContent === "Pause",
		);
		await snap("watch");
		const box = await p.locator("#recover").boundingBox();
		assert.ok(box.y + box.height < height);
		if (width === 390) {
			await p.waitForFunction(() =>
				document.querySelector("#scene").textContent.includes("blocked"),
			);
			await p.waitForFunction(() =>
				document.querySelector("#scene").textContent.includes("Recovered"),
			);
			assert.ok(
				await p.evaluate(() => {
					const [v, w] = document.querySelectorAll("video");
					return (
						!v.muted &&
						!v.paused &&
						w.muted &&
						Math.abs(w.currentTime - v.currentTime - 1.25) < 0.13
					);
				}),
			);
			await snap("restored");
			await p.waitForFunction(
				() => document.querySelector("#play").textContent === "Replay",
			);
			await p.click("#again");
			await p.waitForFunction(
				() => document.querySelector("#play").textContent === "Pause",
			);
			await p.keyboard.press("2");
			await p.waitForSelector('#two[aria-pressed="true"]');
		}
		await p.click("#restart");
		await p.locator("#host").setInputFiles("public/garba-house.mp4");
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
		assert.deepEqual(errors, []);
		await p.close();
	}
} finally {
	await b.close();
}
