import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { chromium, webkit } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
const url = process.env.AF_URL || "http://localhost:5173";
const live = url === "https://afterframe-mumbai.vercel.app";
let step = "start";
let uploads = 0,
	downloads = 0;
const guestBrowser = process.env.AF_WEBKIT ? await webkit.launch() : b;
const h = await b.newPage({ viewport: { width: 1440, height: 900 } });
try {
	const g = await guestBrowser.newPage({
		isMobile: true,
		hasTouch: true,
		viewport: { width: 390, height: 844 },
	});
	const errors = [];
	for (const p of [h, g]) {
		p.setDefaultTimeout(live ? 35000 : 18000);
		p.on("response", (r) => {
			if (
				new URL(r.url()).hostname.endsWith(".s3.ap-south-1.amazonaws.com") &&
				r.ok()
			) {
				if (r.request().method() === "PUT") uploads++;
				if (r.request().method() === "GET") downloads++;
			}
			if (live && r.status() >= 400 && r.url().endsWith("/api/bridge"))
				console.log(step, "relay", r.status());
		});
		p.on("pageerror", (e) => errors.push(e.message));
	}
	const requests = [];
	h.on("request", (r) => {
		if (
			r.url().includes("/v1/") ||
			(r.url().endsWith("/api/bridge") &&
				r.method() !== "GET" &&
				r.headers()["x-af-route"] !== "unlock") ||
			r.url().endsWith(".mp4")
		)
			requests.push(r.method());
	});
	await h.goto(url);
	if (live && process.env.AF_GATED === "1") {
		step = "host access";
		await h.fill(
			"#code",
			readFileSync(homedir() + "/.afterframe/phone-code", "utf8").trim(),
		);
		await h.click("button");
		await h.waitForSelector("#host", { state: "attached" });
	}
	step = "local trim";
	assert.equal(await h.locator("video,#demo,#tech").count(), 0);
	await h.locator("#host").setInputFiles("public/house.mp4");
	await h.waitForSelector("#left");
	await h.click("#invite");
	await h.fill("#name", "Asha");
	await h.fill("#alias", "Sangeet");
	assert.deepEqual(requests, []);
	step = "create";
	await h.click("#createFilm");
	const link = await h.inputValue("#link");
	step = "join";
	await g.goto(link);
	await g.waitForSelector("#guest", { state: "attached" });
	if (live) {
		const denied = await g.evaluate(async (fragment) => {
			const [, room, key] = fragment.split("/");
			return (
				await fetch("/api/bridge", {
					method: "POST",
					headers: {
						"x-afterframe": "1",
						"x-af-route": room + "/results",
						"content-type": "application/json",
						authorization: "Bearer " + key,
					},
					body: "{}",
				})
			).status;
		}, new URL(link).hash);
		assert.equal(denied, 403);
		assert.equal(new URL(g.url()).hash, "");
	}
	await g.waitForSelector("#guest", { state: "attached" });
	await g.screenshot({
		path: "test-results/join390.jpg",
		animations: "disabled",
	});
	step = "search";
	await g
		.locator("#guest")
		.setInputFiles(["public/guard.mp4", "public/stage.mp4"]);
	await g.click("#encode");
	await g.waitForSelector("#editFilm");
	assert.equal(await g.isChecked("#editFilm"), false);
	await g.screenshot({
		path: "test-results/consent390.jpg",
		animations: "disabled",
		fullPage: true,
	});
	assert.equal(uploads, 0);
	step = "approve";
	await g.check("#editFilm");
	await g.click("#approve");
	await g.waitForSelector("#withdraw");
	step = "studio";
	await h.waitForSelector("#saveFilm:enabled");
	await h.screenshot({
		path: "test-results/auto1440.jpg",
		animations: "disabled",
	});
	if (live) {
		assert.equal(uploads, 1);
		assert.equal(downloads, 1);
	}
	step = "withdraw";
	assert.equal(await h.locator(".shot").count(), 3);
	await g.click("#withdraw");
	await h.waitForSelector("#delete");
	assert.equal(await h.locator("#saveFilm").count(), 0);
	step = "delete";
	await h.click("#delete");
	await h.waitForSelector("#host", { state: "attached" });
	assert.deepEqual(errors, []);
	console.log(
		"Private upload, automatic guest match, exact preview, approved auto-edit, withdrawal and deletion passed",
	);
} catch (error) {
	if (!live) throw error;
	console.error(
		"Failed at",
		step,
		"uploads",
		uploads,
		"downloads",
		downloads,
		error.name,
	);
	process.exitCode = 1;
} finally {
	if (live) {
		const cleaned = await h
			.evaluate(async () => {
				const room = JSON.parse(sessionStorage.getItem("owner") || "null");
				if (!room) return true;
				return (
					await fetch("/api/bridge", {
						method: "POST",
						headers: {
							"content-type": "application/json",
							"x-afterframe": "1",
							"x-af-route": room.id + "/delete",
							authorization: "Bearer " + room.owner,
						},
						body: "{}",
					})
				).ok;
			})
			.catch(() => false);
		console.log("Synthetic cleanup", cleaned, "PUT", uploads, "GET", downloads);
		if (!cleaned) process.exitCode = 1;
	}
	if (guestBrowser !== b) await guestBrowser.close();
	await b.close();
}
