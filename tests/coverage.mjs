import assert from "node:assert/strict";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage({
		viewport: { width: 390, height: 844 },
		reducedMotion: "reduce",
	});
	p.setDefaultTimeout(5500);
	await p.goto(process.env.AF_URL || "http://localhost:5173");
	await p.locator("#host").setInputFiles("public/house.mp4");
	await p.click("#local");
	await p
		.locator("#guest")
		.setInputFiles(["public/stage.mp4", "build/mobile/partial.mp4"]);
	await p.waitForSelector(".coverageChoice");
	console.log(await p.locator(".coverage").innerText());
	assert.equal(await p.locator(".coverageChoice").count(), 2);
	const partial = p
		.locator(".coverageChoice")
		.filter({ hasText: /1\.0\d–7\./ });
	await p
		.locator(".coverageChoice")
		.filter({ hasText: /0\.00–8/ })
		.click();
	await p.waitForSelector("#two:enabled");
	await partial.click();
	await p.waitForSelector("#two:enabled");
	await p.click("#two");
	await p.click("#sound");
	await p.screenshot({ path: "test-results/coverage.jpg", fullPage: true });
	await p.locator(".track").press("Home");
	assert.ok(await p.isDisabled("#two"));
	assert.ok(await p.isDisabled("#sound"));
	assert.equal(await p.getAttribute("#one", "aria-pressed"), "true");
	await p.click("#play");
	await p.waitForSelector("#two:enabled");
	await p.click("#two");
	await p.click("#play");
	await p.locator(".track").press("End");
	assert.ok(await p.isDisabled("#two"));
	await p.evaluate(() => {
		document.documentElement.style.fontSize = "200%";
	});
	await p.screenshot({
		path: "test-results/coverage-large.jpg",
		fullPage: true,
	});
	assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
} finally {
	await b.close();
}
