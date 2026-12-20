import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pair } from "./pair.mjs";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
	page.setDefaultTimeout(8000);
	await page.goto(process.env.AF_URL || "http://localhost:5173");
	await pair(page);
	await page.click("#two");
	await page.click("#sound");
	if ((await page.innerText("#play")) === "Play") await page.click("#play");
	await page.waitForFunction(
		() => document.querySelector("#play").textContent === "Pause",
	);
	await page.evaluate(() => {
		const second = document.querySelectorAll("video")[1];
		second.src = "data:video/mp4;base64,AAAA";
	});
	await page.waitForFunction(
		() => document.querySelectorAll("video")[1].error !== null,
	);
	await page
		.locator("#angleHelp")
		.filter({ hasText: /second view/i })
		.waitFor();
	await page.screenshot({ path: "test-results/recovery.jpg" });
	assert.equal(await page.locator("#one").getAttribute("aria-pressed"), "true");
	assert.ok(await page.isDisabled("#two"));
	assert.ok(await page.isDisabled("#sound"));
	const original = page.locator("video").first();
	assert.ok(await original.evaluate((v) => v.paused && !v.muted));
	await page.locator(".track").press("Home");
	await page.click("#play");
	await page.waitForFunction(() => {
		const [v, w] = document.querySelectorAll("video");
		return (
			!v.paused &&
			v.currentTime > 1.2 &&
			v.currentTime < 3 &&
			w.paused &&
			w.muted
		);
	});
	await page.click("#play");
	assert.ok(await original.evaluate((v) => v.paused));
	console.log(
		"Failed second angle restored original picture, audio, seek and playback",
	);
} finally {
	await browser.close();
}
