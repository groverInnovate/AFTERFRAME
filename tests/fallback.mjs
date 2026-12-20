import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pair } from "./pair.mjs";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const p = await browser.newPage();
	await p.addInitScript(() => {
		Object.defineProperty(globalThis, "AudioDecoder", {
			value: undefined,
			configurable: true,
		});
	});
	await p.goto(process.env.AF_URL || "http://localhost:5173");
	await pair(p);
	assert.equal(await p.locator("#two").count(), 1);
	const blocked = await p.evaluate(async () => {
		const { cut } = await import("/src/media.ts");
		const file = await (await fetch("/stage.mp4")).blob();
		try {
			await cut(file, 1, 5);
			return false;
		} catch (error) {
			return /Exact audio export/.test(error.message);
		}
	});
	assert.equal(blocked, true);
	console.log(
		"Short local audio matched without AudioDecoder. Exact export blocked.",
	);
} finally {
	await browser.close();
}
