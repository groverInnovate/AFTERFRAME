import { chromium, firefox, webkit } from "playwright";
import { pair } from "./pair.mjs";

for (const engine of [chromium, webkit, firefox]) {
	let b;
	try {
		b = await engine.launch();
		const p = await b.newPage({ viewport: { width: 390, height: 844 } });
		await p.goto(process.env.AF_URL || "http://localhost:4173");
		p.setDefaultTimeout(10000);
		await pair(p);
		await p.waitForFunction(
			() =>
				document.querySelector("#two") ||
				document.querySelector("footer").textContent.includes("Error"),
			null,
			{ timeout: 8000 },
		);
		console.log(
			engine.name(),
			b.version(),
			(await p.locator("footer").textContent()) || "sample matched",
		);
	} catch (e) {
		process.exitCode = 1;
		console.log(engine.name(), String(e).slice(0, 100));
	} finally {
		await b?.close();
	}
}
