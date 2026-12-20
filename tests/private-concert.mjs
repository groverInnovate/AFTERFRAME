import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	for (const width of [1440, 390]) {
		const p = await browser.newPage({
			viewport: { width, height: width === 390 ? 844 : 940 },
			reducedMotion: width === 390 ? "reduce" : "no-preference",
		});
		const errors = [],
			outgoing = [];
		p.on("pageerror", (e) => errors.push(e.message));
		p.on("request", (r) => {
			if (
				r.method() !== "GET" ||
				r.url().includes("/v1/") ||
				r.url().startsWith("https:")
			)
				outgoing.push(r.url());
		});
		p.on("response", (r) => {
			if (r.status() >= 400) console.log(r.status(), r.url());
		});
		p.on("pageerror", (e) => console.log(e.message));
		p.setDefaultTimeout(16000);
		await p.goto("http://127.0.0.1:4179/", { waitUntil: "domcontentloaded" });
		await p.waitForSelector("#demo");
		assert.match(await p.innerText("main"), /6-second concert demo/i);
		await p.waitForFunction(() =>
			[...document.querySelectorAll("video")].every(
				(v) => v.readyState >= 2 && !v.seeking,
			),
		);
		if (width === 1440) {
			await p.waitForFunction(
				() =>
					document.querySelector("#split").value === "100" &&
					!document.querySelector("video").paused,
			);
			await p.waitForSelector(".revealed");
			assert.ok(
				await p.evaluate(() =>
					[...document.querySelectorAll("video")].every(
						(v) => v.muted && !v.paused,
					),
				),
			);
			await p.waitForFunction(
				() =>
					document.querySelector("#split").value === "46" &&
					document.querySelector("video").paused,
			);
		} else {
			assert.equal(await p.inputValue("#split"), "46");
		}
		await p.click("#tech");
		await p.click("#signal");
		await p.waitForSelector("#shift:visible");
		await p.waitForFunction(
			() => document.querySelector("#shift").value === "-0.01",
		);
		assert.equal(await p.inputValue("#shift"), "-0.01");
		await p.click("#watch");
		await p.waitForSelector('#two[aria-pressed="true"]');
		assert.ok(
			await p.evaluate(() => {
				const [a, b] = document.querySelectorAll("video");
				return (
					!a.paused &&
					!a.muted &&
					b.muted &&
					Math.abs(a.currentTime - b.currentTime - 0.01) < 0.12
				);
			}),
		);
		await p.click("#missed");
		await p.waitForFunction(() =>
			[...document.querySelectorAll("video")].every(
				(v) => v.paused && !v.seeking,
			),
		);
		assert.ok(Math.abs(Number(await p.inputValue(".track")) - 2.36) < 0.01);
		await p.screenshot({ path: `test-results/lost${width}.jpg` });
		await p.click("#two");
		await p.screenshot({ path: `test-results/found${width}.jpg` });
		await p.click("#again");
		await p.waitForFunction(
			() => document.querySelector("#play").textContent === "Replay",
		);
		if (width === 1440) {
			await p.click("#recover");
			await p.waitForSelector("#saveFilm:enabled");
			assert.equal(await p.locator(".shot").count(), 2);
			assert.match(await p.textContent("#timing"), /5 sound checks/);
		}
		assert.deepEqual(errors, []);
		assert.deepEqual(outgoing, []);
		console.log("Private concert verified", width);
		await p.close();
	}
} finally {
	await browser.close();
}
