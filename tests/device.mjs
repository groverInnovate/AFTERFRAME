import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { pair } from "./pair.mjs";

for (const engine of [chromium, webkit]) {
	const b = await engine.launch(
		engine === chromium ? { channel: "chrome" } : {},
	);
	try {
		const p = await b.newPage({
			viewport: { width: 390, height: 844 },
			isMobile: true,
			hasTouch: true,
		});
		p.setDefaultTimeout(14000);
		await p.goto(process.env.AF_URL || "http://localhost:5173");
		const manifest = await p.evaluate(
			async () =>
				await (
					await fetch(document.querySelector("link[rel=manifest]").href)
				).json(),
		);
		assert.equal(manifest.display, "standalone");
		await p.waitForLoadState("networkidle");
		await p.context().setOffline(true);
		await p.click("#device");
		await p.getByText(/encoded, trimmed and decoded/).waitFor();
		await pair(p);
		console.log(engine.name(), await p.locator("footer").textContent());
		await p.screenshot({
			path: `test-results/device-${engine.name()}.png`,
			fullPage: true,
		});
		assert.equal(
			await p.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth,
			),
			true,
		);
		assert.equal(await p.locator("#two").isEnabled(), true);
	} finally {
		await b.close();
	}
}
