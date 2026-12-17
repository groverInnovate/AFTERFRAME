import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
try {
	const page = async () => {
		const p = await browser.newPage({
			viewport: { width: 390, height: 844 },
			reducedMotion: "reduce",
		});
		p.setDefaultTimeout(13000);
		return p;
	};
	const host = await page();
	await host.goto(process.env.AF_URL || "http://localhost:5173");
	await host.locator("#host").setInputFiles("public/house.mp4");
	await host.click("#invite");
	await host.fill("#name", "Host");
	await host.fill("#alias", "Theatre");
	assert.ok(!(await host.isChecked("#askEdit")));
	await host.check("#askEdit");
	assert.ok(await host.isChecked("#allow"));
	await host.click("#create");
	const link = await host.inputValue("#link");
	async function guest(edit) {
		const p = await page();
		await p.goto(link);
		await p.locator("#guest").setInputFiles("public/stage.mp4");
		await p.click("#encode");
		await p.waitForSelector("#editFilm");
		assert.ok(!(await p.isChecked("#editFilm")));
		await p.check(edit ? "#editFilm" : "#save");
		assert.equal(await p.isChecked("#editFilm"), edit);
		await p.click("#approve");
		await p.waitForSelector("#withdraw");
		return p;
	}
	const saveOnly = await guest(false);
	await host.waitForSelector("#view");
	assert.equal(await host.locator("#combine").count(), 0);
	const editor = await guest(true);
	await host.waitForSelector("#view1");
	assert.match(
		await host.locator("#combine").innerText(),
		/1 edit-approved angle/,
	);
	let reads = 0;
	host.on("request", (r) => {
		if (r.url().endsWith("/play")) reads++;
	});
	await host.click("#combine");
	await host.waitForSelector("#saveFilm:enabled");
	assert.equal(reads, 1);
	assert.match(await host.locator("#mic").innerText(), /Angle 3/);
	await editor.click("#withdraw");
	await host.waitForSelector("#view");
	assert.equal(await host.locator("#saveFilm,#combine").count(), 0);
	await saveOnly.click("#withdraw");
	await host.click("#delete");
	console.log(
		"Save-only clip excluded, edit consent honored, withdrawal cleared the active edit.",
	);
} finally {
	await browser.close();
}
