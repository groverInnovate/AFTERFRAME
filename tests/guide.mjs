import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const b = process.env.AF_WEBKIT
	? await webkit.launch()
	: await chromium.launch({ channel: "chrome" });
const url = process.env.AF_URL || "http://localhost:5173";
try {
	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[1280, 720],
		[320, 680],
		[768, 1024],
		[1024, 768],
	]) {
		const context = await b.newContext({
			viewport: { width, height },
			reducedMotion: width === 1440 ? "no-preference" : "reduce",
		});
		const p = await context.newPage();
		const errors = [];
		context.on("page", (t) => t.on("pageerror", (e) => errors.push(e.message)));
		context.on("request", (r) => {
			// The production workspace starts its DSP worker from a private blob URL.
			const u = new URL(r.url());
			const worker = u.protocol === "blob:" && r.resourceType() === "script";
			if (
				r.method() !== "GET" ||
				u.origin !== new URL(url).origin ||
				(!worker &&
					(!/^https?:$/.test(u.protocol) ||
						/\.mp4$|^\/(v1|api)\//.test(u.pathname)))
			)
				errors.push(r.method() + " unexpected request");
		});
		context.setDefaultTimeout(15000);
		await p.goto(url);
		const shot = async (t, name) => {
			await t.evaluate(() => document.fonts.ready);
			if (width === 1440) await t.waitForTimeout(name === "story" ? 2000 : 800);
			if (width === 1440 || width === 390 || name === "map" || width === 320)
				await t.screenshot({
					path: "test-results/guide-" + name + width + ".jpg",
					fullPage: true,
				});
			const dims = await t.evaluate(() => [
				document.documentElement.scrollWidth,
				document.documentElement.scrollHeight,
			]);
			if (["story", "match", "map", "studio"].includes(name)) {
				const words = await t.locator("#stage p:visible").allInnerTexts();
				assert.ok(
					words.join(" ").trim().split(/\s+/).length <= 12,
					"Keep the main caption short",
				);
				if (width === 390)
					assert.ok(dims[1] <= height + 2, "Fit " + name + " on a phone");
			}
			if (dims[0] > width || dims[1] > height + 2)
				console.log(name, width, dims.join("x"));
			assert.ok(dims[0] <= width);
			if (width >= 1024 && name !== "home")
				assert.ok(
					dims[1] <= height + 2,
					"Keep " + name + " inside the laptop viewport",
				);
		};
		await p.waitForSelector("#host", { state: "attached" });
		await shot(p, "home");
		const opened = context.waitForEvent("page");
		await p.click("a.explain");
		const t = await opened;
		await t.waitForSelector(".theatre");
		await shot(t, "story");
		assert.equal(await t.locator("nav button").count(), 4);
		if (width === 1440) {
			await t.click("#motion");
			await t.waitForSelector("body.quiet");
			await t.click("#motion");
		}
		await t.keyboard.press("ArrowRight");
		await t.waitForSelector("#score");
		await t.click('[data-to="signal"]');
		await t.waitForSelector("#heat");
		await shot(t, "signal");
		await t.click("#listen");
		await t.waitForSelector("#listen:text('Stop sound')");
		await t.click("#next");
		await t.waitForSelector("#score");
		await t.click("#align");
		await t.getByText("In sync.", { exact: true }).waitFor();
		await shot(t, "match");
		assert.equal(await t.innerText("#seconds"), "1.25 s");
		await t.keyboard.press("ArrowRight");
		await t.waitForSelector(".network");
		assert.equal(
			await t.innerText(".playTrace"),
			width === 1440 ? "Stop flow" : "Play flow",
		);
		await t.keyboard.press("ArrowLeft");
		await t.waitForSelector("#example");
		for (const [example, message] of [
			["repeated", "Two strong peaks."],
			["different", "No reliable match."],
		]) {
			await t.selectOption("#example", example);
			await t.click("#align");
			await t.getByText(message, { exact: true }).waitFor();
		}
		await t.keyboard.press("3");
		await t.click('[data-route="2"]');
		await shot(t, "map");
		assert.equal(await t.locator(".media").count(), 1);
		if (width === 1440) {
			await t.click(".playTrace");
			await t.waitForSelector('[data-route="1"][aria-pressed="true"]');
			await t.click(".playTrace");
		}
		await t.click('[data-node="7"]');
		assert.match(await t.innerText(".description"), /SHA-256/);
		await t.click("summary");
		await t.click('[data-op="2"]');
		assert.match(await t.innerText(".description"), /CloudFormation/);
		await t.click('[data-route="5"]');
		assert.match(await t.innerText(".description"), /EventBridge/);
		await t.click('[data-to="consent"]');
		await t.click('[data-right="3"]');
		await shot(t, "consent");
		assert.equal(await t.innerText("#studio"), "Eligible");
		await t.click('[data-right="4"]');
		assert.equal(await t.innerText("#studio"), "Closed");
		await t.click("#prev");
		await t.click("#next");
		await t.waitForSelector(".cam1");
		await shot(t, "studio");
		const tracks = await t.locator(".ticks:not(.alt)").boundingBox();
		const strip = await t.locator("#film").boundingBox();
		assert.ok(
			tracks.width > width * 0.25 && Math.abs(tracks.width - strip.width) < 2,
		);
		const preview = t.locator("#selected");
		assert.equal(await preview.getAttribute("href"), "#angle-b");
		if (width === 1440) {
			await t.click("#playCut");
			for (const angle of ["a", "b", "a"]) {
				await t.waitForSelector('#selected[href="#angle-' + angle + '"]', {
					state: "attached",
					timeout: 5500,
				});
				assert.equal(await t.innerText("#playCut"), "Stop");
			}
			await t.waitForSelector('#playCut:text("Play 8 s")', { timeout: 4000 });
		}
		await t.locator("#blocked").press("End");
		assert.equal(await t.innerText("#window"), "5.5–8 s");
		await t.click("#other");
		assert.equal(await t.locator(".cam1").count(), 0);
		assert.equal(await preview.getAttribute("href"), "#angle-a");
		await t.click('[data-to="impact"]');
		await t.waitForSelector("#count");
		await shot(t, "impact");
		await t.locator("#count").press("End");
		assert.match(await t.innerText("#savings"), /592/);
		await t.click('.actions [data-to="story"]');
		await t.waitForSelector(".theatre");
		assert.deepEqual(errors, []);
		console.log(width, "passed");
		await context.close();
	}
} finally {
	await b.close();
}
