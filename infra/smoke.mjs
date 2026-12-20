import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const safe = join(homedir(), ".afterframe");
const local = process.env.AF_LOOPBACK === "1";
const host = local
	? "127.0.0.1:4179"
	: readFileSync(join(safe, "domain"), "utf8").trim();
if (!local) assert.match(host, /^[a-z0-9]+\.cloudfront\.net$/);
const code = local ? null : readFileSync(join(safe, "lab-code"), "utf8").trim();
const origin = local ? "http://127.0.0.1:4179" : `https://${host}`;
const b = await chromium.launch({ channel: "chrome" });
let h;
let step = "start";
const operations = new Set([
	"create",
	"results",
	"approve",
	"stage",
	"complete",
	"withdraw",
	"delete",
	"request",
	"clip",
	"get",
	"open",
	"join",
]);
const seen = new Set();
try {
	async function page() {
		const p = await b.newPage({ viewport: { width: 390, height: 844 } });
		p.setDefaultTimeout(30000);
		p.on("response", (r) => {
			const u = new URL(r.url());
			const s3 = u.hostname.endsWith(".s3.ap-south-1.amazonaws.com");
			if (!s3 && !u.pathname.startsWith("/v1/")) return;
			const op = u.pathname.split("/").at(-1);
			const label = [
				s3 ? "Mumbai S3" : "API",
				r.request().method(),
				!s3 && operations.has(op) ? op : "",
				r.status(),
			].join(" ");
			if (!seen.has(label)) console.log(label);
			seen.add(label);
		});
		if (!local)
			await p.context().addCookies([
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
	if (!local) {
		const locked = await b.newPage();
		await locked.goto(origin);
		assert.equal(await locked.locator("input[type=password]").count(), 1);
		await locked.close();
	}
	h = await page();
	const g = await page();
	step = "capability";
	await h.goto(origin);
	await h.click("#device");
	await h.getByText(/ready for this sample/).waitFor();
	await h.locator("#host").setInputFiles("public/house.mp4");
	step = "create";
	await h.click("#invite");
	await h.fill("#name", "Lab");
	await h.fill("#alias", "Shadow theatre");
	await h.fill("#hours", "1");
	await h.click("#create");
	const link = await h.inputValue("#link");
	assert.ok(link.startsWith(`${origin}/#guest/`));
	step = "invite";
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
	step = "local match";
	await g.click("#encode");
	await g.waitForSelector("#approve");
	assert.ok(!leak);
	approved = true;
	step = "upload";
	await g.click("#approve");
	await g.waitForSelector("#withdraw");
	assert.equal(puts, 1);
	step = "playback";
	await h.click("#view");
	await h.click("#two");
	if (local) {
		await h.click("#play");
		await h.waitForFunction(() =>
			Array.from(document.querySelectorAll("video")).some(
				(v) => !v.paused && v.currentTime > 0,
			),
		);
		await h.waitForTimeout(1200);
		await h.screenshot({
			path: "build/loopback/verified.jpg",
			mask: [h.locator("#link")],
		});
	}
	assert.equal(await h.locator("#download").count(), 0);
	step = "withdrawal";
	await g.click("#withdraw");
	await h.waitForSelector("#delete");
	step = "deletion";
	await h.click("#delete");
	await h.getByText(/approved clips deleted/).waitFor();
	console.log(
		"Passed private access, sample, consent, S3 PUT, aligned playback, withdrawal and deletion",
	);
} catch {
	console.error("Dev smoke failed during", step);
	process.exitCode = 1;
} finally {
	if (h && (await h.locator("#delete").count()))
		await h.click("#delete").catch(() => {});
	await b.close();
}
