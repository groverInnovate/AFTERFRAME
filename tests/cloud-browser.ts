import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import jsQR from "jsqr";
import { chromium } from "playwright";
import { coordinate, type RecordState, type Store } from "../src/cloud";
import { validate } from "../src/service";

const origin = "https://afterframe.test";
const media = "https://test.s3.ap-south-1.amazonaws.com";
let record: RecordState | undefined;
let uploaded: Buffer | undefined;
let puts = 0;
const store: Store = {
	async load() {
		return structuredClone(record);
	},
	async commit(r) {
		record = structuredClone({ ...r, rev: r.rev + 1 });
	},
	async put() {
		return `${media}/object`;
	},
	async get() {
		return `${media}/object`;
	},
	async verify(_, c) {
		return Boolean(uploaded && (await validate(uploaded, c.length)));
	},
	async remove() {
		uploaded = undefined;
	},
};
const browser = await chromium.launch({ channel: "chrome" });
try {
	async function page() {
		const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
		p.setDefaultTimeout(8000);
		await p.route("**/*", async (route) => {
			const req = route.request(),
				u = new URL(req.url());
			if (u.origin === media) {
				if (req.method() === "PUT") {
					const data = req.postDataBuffer();
					assert.ok(data);
					assert.equal(req.headers()["if-none-match"], "*");
					assert.equal(
						req.headers()["x-amz-checksum-sha256"],
						createHash("sha256").update(data).digest("base64"),
					);
					uploaded = data;
					puts++;
				}
				return route.fulfill({
					status: 200,
					headers: { "access-control-allow-origin": origin },
					body: req.method() === "GET" ? uploaded : undefined,
				});
			}
			assert.equal(u.origin, origin);
			if (u.pathname.startsWith("/v1/")) {
				const { status, data } = await coordinate(
					store,
					u.pathname.slice(4),
					req.headers().authorization.slice(7),
					req.postData() || "",
				);
				return route.fulfill({ status, json: data });
			}
			const path = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
			const types: Record<string, string> = {
				js: "text/javascript",
				html: "text/html",
				css: "text/css",
				mp4: "video/mp4",
				woff2: "font/woff2",
			};
			return route.fulfill({
				body: await readFile(`build/dev/web/${path}`),
				contentType: types[path.split(".").pop() || ""],
			});
		});
		return p;
	}
	const h = await page(),
		g = await page();
	await h.goto(origin);
	await h.locator("#host").setInputFiles("public/house.mp4");
	await h.click("#invite");
	await h.fill("#name", "Host");
	await h.fill("#alias", "Dev");
	await h.click("#create");
	await h.click("#invitation summary");
	const image = await h.locator("#invitation canvas").evaluate((el) => {
		const canvas = el as HTMLCanvasElement;
		const size = canvas.width;
		const data = canvas.getContext("2d")?.getImageData(0, 0, size, size).data;
		if (!data) throw Error("Missing QR pixels");
		let binary = "";
		for (let i = 0; i < data.length; i += 16000)
			binary += String.fromCharCode(...data.subarray(i, i + 16000));
		return { pixels: btoa(binary), size };
	});
	const decoded = jsQR(
		new Uint8ClampedArray(Buffer.from(image.pixels, "base64")),
		image.size,
		image.size,
	);
	assert.ok(decoded);
	assert.equal(decoded.data, await h.inputValue("#link"));
	await g.goto(decoded.data);
	await g.locator("#guest").setInputFiles("public/stage.mp4");
	await g.click("#encode");
	await g.waitForSelector("#approve");
	assert.equal(puts, 0);
	await g.click("#approve");
	await g.waitForSelector("#withdraw");
	assert.equal(puts, 1);
	await h.click("#view");
	await h.click("#two");
	assert.equal(await h.locator("#download").count(), 0);
	await g.click("#withdraw");
	await h.waitForSelector("#delete");
	assert.equal(uploaded, undefined);
	await h.click("#delete");
	await h.getByText(/approved clips deleted/).waitFor();
	console.log(
		"Cloud build against intercepted transport: verified QR guest join, consent, direct PUT, playback, view-only rights, withdrawal, delete",
	);
} finally {
	await browser.close();
}
