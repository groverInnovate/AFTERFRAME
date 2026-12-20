import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium, webkit } from "playwright";

mkdirSync("test-results", { recursive: true });
const url = pathToFileURL("build/AFTERFRAME.html").href;
for (const engine of [chromium, webkit]) {
	const browser = await engine.launch(
		engine === chromium ? { channel: "chrome" } : {},
	);
	try {
		const p = await browser.newPage({
			viewport: { width: 1440, height: 810 },
			reducedMotion: "reduce",
			hasTouch: true,
			offline: true,
		});
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		p.on("request", (r) => {
			if (/^https?:/.test(r.url())) errors.push("Unexpected network request");
		});
		await p.goto(url);
		await p.evaluate(() => document.fonts.ready);
		assert.ok(
			await p.evaluate(() =>
				Array.from(document.images).every(
					(img) => img.complete && img.naturalWidth > 0,
				),
			),
		);
		const key = (k) => p.keyboard.press(k);
		await key("n");
		assert.equal(await p.locator("dialog[open] li").count(), 7);
		assert.equal(await p.innerText("#duration"), "41 seconds");
		await key("Escape");
		await key("s");
		assert.equal(await p.getAttribute("#music", "aria-pressed"), "true");
		await key("s");
		await key("u");
		await key("n");
		assert.equal(await p.locator("dialog[open] li").count(), 5);
		assert.equal(await p.innerText("#duration"), "47 seconds");
		assert.equal(
			await p.innerText("dialog time:first-of-type >> nth=0"),
			"0:00",
		);
		await key("Escape");
		await key("h");
		for (const [width, height] of [
			[320, 640],
			[390, 844],
			[768, 1024],
			[844, 390],
			[1024, 768],
			[1440, 810],
		]) {
			await p.setViewportSize({ width, height });
			await key("Home");
			for (let i = 1; i <= 12; i++) {
				if (i > 1) await key("ArrowRight");
				assert.equal(await p.locator("section[aria-hidden=false]").count(), 1);
				assert.equal(
					await p.innerText("#count"),
					i <= 7 ? "0" + i + " / 07" : "0" + (i - 7) + " / 05",
				);
				if (engine === chromium && i > 7 && [1440, 390, 1024].includes(width))
					await p.screenshot({
						path: "test-results/case-" + width + "-" + i + ".jpg",
					});
				assert.ok(
					await p.locator("section.active .copy").evaluate((el) => {
						const box = el.getBoundingClientRect();
						return (
							box.top >= -1 &&
							box.bottom <= innerHeight + 1 &&
							el.scrollWidth <= innerWidth + 1
						);
					}),
					width + "px slide " + i,
				);
			}
		}
		await key("u");
		await key("ArrowLeft");
		assert.equal(await p.innerText("#count"), "07 / 07");
		await key("ArrowRight");
		assert.equal(await p.innerText("#count"), "01 / 05");
		await key("Home");
		await p.touchscreen.tap(900, 440);
		assert.equal(await p.innerText("#count"), "02 / 07");
		await key("ArrowLeft");
		await key("p");
		await p.waitForSelector(".dance.active", { timeout: 8500 });
		await key("p");
		assert.match(await p.getAttribute("#run", "title"), /Play/);
		await p.goto(url + "#use-cases");
		await p.waitForSelector(".garba.active");
		await key("s");
		await key("ArrowRight");
		assert.equal(await p.getAttribute("#music", "aria-pressed"), "true");
		await key("s");
		await key("Home");
		await p.clock.install();
		await key("p");
		for (const seconds of [5, 5, 8, 8, 5, 5, 5]) {
			await p.clock.fastForward(seconds * 1000 + 50);
		}
		assert.equal(await p.innerText("#count"), "07 / 07");
		assert.match(await p.getAttribute("#run", "title"), /Play/);
		await key("u");
		await key("p");
		for (const seconds of [9, 9, 13, 10, 6]) {
			await p.clock.fastForward(seconds * 1000 + 50);
		}
		assert.equal(await p.innerText("#count"), "05 / 05");
		assert.match(await p.getAttribute("#run", "title"), /Play/);
		await key("p");
		assert.equal(await p.innerText("#count"), "01 / 05");
		assert.deepEqual(errors, []);
		console.log(
			engine.name(),
			"offline, layout, navigation, script, music controls, timed advance passed",
		);
	} finally {
		await browser.close();
	}
}
