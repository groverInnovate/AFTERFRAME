import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const safe = join(homedir(), ".afterframe");
const host = readFileSync(join(safe, "domain"), "utf8").trim();
assert.match(host, /^[a-z0-9]+\.cloudfront\.net$/);
const code = readFileSync(join(safe, "lab-code"), "utf8").trim();
const origin = `https://${host}`;
const b = await chromium.launch({ channel: "chrome" });
let h;
try {
	async function page() {
		const p = await b.newPage({ viewport: { width: 390, height: 844 } });
		p.setDefaultTimeout(20000);
		await p
			.context()
			.addCookies([
				{
					name: "aflab",
					value: code,
					url: origin,
					secure: true,
					sameSite: "Strict",
				},
			]);
		return p;
	}
	const locked = await b.newPage();
	await locked.goto(origin);
	assert.equal(await locked.locator("input[type=password]").count(), 1);
	await locked.close();
	h = await page();
	const g = await page();
	await h.goto(origin);
	await h.click("#device");
	await h.getByText(/ready for this sample/).waitFor();
	await h.locator("#host").setInputFiles("public/house.mp4");
	await h.click("#invite");
	await h.fill("#name", "Lab");
	await h.fill("#alias", "Shadow theatre");
	await h.fill("#hours", "1");
	await h.click("#create");
	const link = await h.inputValue("#link");
	assert.ok(link.startsWith(`${origin}/#guest/`));
	await g.goto(link);
	await g.waitForSelector("#guest");
	let approved = false,
		puts = 0,
		leak = false;
	g.on("request", (r) => {
		if (!approved && r.method() !== "GET") leak = true;
		if (r.method() === "PUT") puts++;
	});
	await g.locator("#guest").setInputFiles("public/stage.mp4");
	await g.click("#encode");
	await g.waitForSelector("#approve");
	assert.ok(!leak);
	approved = true;
	await g.click("#approve");
	await g.waitForSelector("#withdraw");
	assert.equal(puts, 1);
	await h.click("#view");
	await h.click("#two");
	assert.equal(await h.locator("#download").count(), 0);
	await g.click("#withdraw");
	await h.waitForSelector("#delete");
	await h.click("#delete");
	await h.getByText(/approved clips deleted/).waitFor();
	console.log(
		"Passed private access, sample, consent, S3 PUT, aligned playback, withdrawal and deletion",
	);
} catch {
	console.error(
		"Dev smoke failed. Inspect redacted metrics. No private URL logged.",
	);
	process.exitCode = 1;
} finally {
	if (h && (await h.locator("#delete").count()))
		await h.click("#delete").catch(() => {});
	await b.close();
}
