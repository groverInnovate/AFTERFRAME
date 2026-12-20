import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	for (const part of ["singer", "hands"]) {
		const p = await browser.newPage({ viewport: { width: 1340, height: 860 } });
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		await p.goto(
			new URL(
				`/tests/concert.html#${part}`,
				process.env.AF_URL || "http://localhost:5189",
			).href,
		);
		await p.waitForSelector("#play:enabled", { timeout: 12000 });
		console.log(part, await p.innerText("[role=status]"));
		assert.match(
			await p.innerText("[role=status]"),
			part === "hands" ? /Manual camera choice/ : /chose the cut/,
		);
		await p.waitForFunction(() =>
			Array.from(document.querySelectorAll("video")).every(
				(v) => v.readyState >= 2 && !v.seeking,
			),
		);
		await p.screenshot({ path: `build/angles/${part}.jpg` });
		await p.click("#play");
		await p.waitForFunction(() => document.querySelector("input").value > 1);
		await p.waitForFunction(
			() => document.querySelector("#play").textContent === "Replay",
			{},
			{ timeout: 9500 },
		);
		await p.click("#inspect");
		await p.setViewportSize({ width: 390, height: 844 });
		assert.ok(await p.evaluate(() => document.body.scrollWidth <= 390));
		await p.screenshot({ path: `build/angles/${part}mobile.jpg` });
		console.log("playback complete");
		await p.close();
	}
} finally {
	await browser.close();
}
