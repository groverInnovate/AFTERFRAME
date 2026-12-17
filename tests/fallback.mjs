import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const p = await browser.newPage();
	await p.addInitScript(() => {
		Object.defineProperty(globalThis, "AudioDecoder", {
			value: undefined,
			configurable: true,
		});
	});
	await p.goto("http://localhost:5173");
	await p.click("#demo");
	await p.waitForFunction(
		() =>
			document.querySelector("#two") ||
			document.querySelector("footer").textContent.includes("Error"),
		null,
		{ timeout: 7000 },
	);
	assert.equal(await p.locator("#two").count(), 1);
	await p.reload();
	await p.click("#device");
	await p.getByText(/Device check incomplete/).waitFor({ timeout: 5000 });
	console.log(
		"Sample aligned without AudioDecoder. Unsupported sharing blocked.",
	);
} finally {
	await browser.close();
}
