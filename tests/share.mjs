import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	const page = async () => {
		const p = await b.newPage({ viewport: { width: 390, height: 844 } });
		p.setDefaultTimeout(9000);
		p.on("pageerror", (e) => console.error(e.message));
		return p;
	};
	const h = await page(),
		g = await page();
	const click = (p, id) => p.locator(`#${id}`).click();
	const snap = (p, name) =>
		p.screenshot({ path: `test-results/${name}.jpg`, fullPage: true });
	await h.goto(process.env.AF_URL || "http://localhost:5173");
	await h.locator("#host").setInputFiles("public/house.mp4");
	await click(h, "invite");
	await h.fill("#name", "Host");
	await h.fill("#alias", "Theatre");
	await h.check("#allow");
	await click(h, "create");
	const link = await h.inputValue("#link");
	assert.equal(await h.getAttribute("#secondTab", "href"), link);
	assert.equal(await h.locator("#invitation canvas").count(), 0);
	await h.locator("#latency").filter({ hasText: /ms/ }).waitFor();
	assert.match(await h.innerText(".trace"), /0 B sent/);
	const tab = h.waitForEvent("popup");
	await click(h, "secondTab");
	const guestTab = await tab;
	await guestTab.waitForSelector("#guest", { state: "attached" });
	assert.equal(
		await guestTab.evaluate(() => sessionStorage.getItem("owner")),
		null,
	);
	await guestTab.close();
	await h.reload();
	await h.locator("#reopen").setInputFiles("public/stage.mp4");
	await h.getByText(/Different recording/).waitFor();
	await h.locator("#reopen").setInputFiles("public/house.mp4");
	await h.waitForSelector("#reopen", { state: "detached" });
	const reject = await page();
	await reject.goto(link);
	await click(reject, "keep");
	await reject.getByText("Kept private").waitFor();
	await reject.close();
	await g.goto(link);
	await g.waitForSelector("#guest");
	assert.ok(!g.url().includes("#"));
	await snap(g, "invite");
	const sent = [];
	let upload = "";
	g.on("request", (r) => {
		if (r.url().startsWith("http")) {
			sent.push(r.url().split("/").pop());
			if (r.url().endsWith("/stage"))
				upload = createHash("sha256").update(r.postDataBuffer()).digest("hex");
		}
	});
	await g.locator("#guest").setInputFiles("public/guard.mp4");
	await g.getByText(/No matching sound/).waitFor();
	await snap(g, "empty");
	await g
		.locator("#guest")
		.setInputFiles(["public/house.mp4", "public/stage.mp4"]);
	await click(g, "next");
	await click(g, "encode");
	await g.waitForSelector("#approve");
	await g.check("#save");
	await snap(g, "consent");
	const digest = await g.evaluate(async () =>
		Array.from(
			new Uint8Array(
				await crypto.subtle.digest(
					"SHA-256",
					await (
						await fetch(document.querySelector("video").src)
					).arrayBuffer(),
				),
			),
		)
			.map((n) => n.toString(16).padStart(2, "0"))
			.join(""),
	);
	assert.deepEqual(sent, []);
	await g.context().setOffline(true);
	await click(g, "approve");
	await g.getByText(/Retry/).first().waitFor();
	await g.context().setOffline(false);
	await click(g, "approve");
	await g.waitForSelector("#withdraw");
	assert.match(await g.innerText(".trace"), /View and save/);
	assert.equal(upload, digest);
	await click(h, "view");
	await click(h, "two");
	await h.waitForSelector("#download");
	const bytes = await h.evaluate(async () =>
		Array.from(
			new Uint8Array(
				await crypto.subtle.digest(
					"SHA-256",
					await (
						await fetch(document.querySelector("#download").href)
					).arrayBuffer(),
				),
			),
		)
			.map((n) => n.toString(16).padStart(2, "0"))
			.join(""),
	);
	assert.equal(bytes, digest);
	await click(g, "withdraw");
	await h.waitForSelector("#delete");
	await click(h, "delete");
	await h.getByText("Request and approved clips deleted.").waitFor();
	await g.goto(link);
	await g
		.getByText(/expired or unavailable/i)
		.first()
		.waitFor();
	await snap(g, "expired");
	console.log("Preview = upload = download. Endpoints", sent);
} finally {
	await b.close();
}
