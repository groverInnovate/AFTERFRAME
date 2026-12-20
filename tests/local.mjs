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
		assert.equal(await p.locator("video,#demo,#tech").count(), 0);
		await p.locator("#host").setInputFiles("public/house.mp4");
		await p.waitForSelector("#left");
		await snap("mark");
		await p.click("#local");
		await p.locator("#guest").setInputFiles("public/stage.mp4");
		await p.click("#two");
		await snap("compare");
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
