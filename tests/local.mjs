import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	for (const [width, height] of [
		[360, 740],
		[390, 844],
		[768, 1024],
		[1440, 900],
		[844, 390],
	]) {
		const p = await browser.newPage({ viewport: { width, height } });
		p.setDefaultTimeout(7000);
		p.on("pageerror", (e) => console.error(e.message));
		await p.goto(process.env.AF_URL || "http://localhost:5173");
		await p.waitForLoadState("networkidle");
		const snap = async (name) => {
			assert.ok(
				await p.evaluate(() => document.body.scrollWidth <= innerWidth),
			);
			await p.screenshot({
				path: `test-results/${name}-${width}.jpg`,
				fullPage: true,
			});
		};
		await snap("start");
		assert.ok(
			await p.locator("#original").evaluate((label) => {
				const range = document.createRange();
				range.selectNodeContents(label);
				return range.getClientRects().length === 1;
			}),
		);
		const split = p.locator("#split");
		await split.press("End");
		assert.equal(
			await split.getAttribute("aria-valuetext"),
			"100% original, 0% stage",
		);
		await split.press("Home");
		assert.equal(
			await split.getAttribute("aria-valuetext"),
			"0% original, 100% stage",
		);
		await p.click("#resetFrame");
		await p.locator("#position").press("Home");
		await p.waitForFunction(() => {
			const [house, stage] = document.querySelectorAll("video");
			return (
				house.readyState >= 2 &&
				stage.readyState >= 2 &&
				Math.abs(house.currentTime - 1) < 0.02 &&
				Math.abs(stage.currentTime - 2.25) < 0.02
			);
		});
		await snap("compare");
		await p.getByText("Try the demo").click();
		await p.getByRole("button", { name: "Stage", exact: true }).click();
		await snap("reveal");
		if (width === 390) {
			await p.reload();
			await p.waitForLoadState("networkidle");
			const requests = [];
			p.on("request", (r) => {
				if (/^https?:/.test(r.url())) requests.push(r.method());
			});
			await p.context().setOffline(true);
			await p.locator("#host").setInputFiles("public/house.mp4");
			await p.getByText("Check on this device").click();
			await p
				.locator("#guest")
				.setInputFiles(["public/guard.mp4", "public/stage.mp4"]);
			await p.getByRole("button", { name: "Angle 2" }).click();
			await snap("local");
			assert.deepEqual(requests, []);
		}
		await p.close();
	}
} finally {
	await browser.close();
}
