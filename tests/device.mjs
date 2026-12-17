import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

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
		await p.click("#device");
		await p
			.getByText(/ready for this sample|Device check incomplete/)
			.waitFor();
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
		if (engine === chromium)
			assert.match(
				await p.locator("footer").textContent(),
				/ready for this sample/,
			);
	} finally {
		await b.close();
	}
}
