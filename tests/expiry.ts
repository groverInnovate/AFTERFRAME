import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { service } from "../src/service";

let now = Date.now();
const api = service(() => now);
const server = createServer(async (req, res) => {
	const path = req.url || "/";
	if (path.startsWith("/v1/")) return api(req, res);
	if (
		path !== "/" &&
		!/^\/(assets\/)?[\w.-]+\.(js|css|woff2?|mp4)$/.test(path)
	) {
		res.writeHead(404).end();
		return;
	}
	const types: Record<string, string> = {
		js: "text/javascript",
		css: "text/css",
		mp4: "video/mp4",
		woff2: "font/woff2",
	};
	res.setHeader(
		"Content-Type",
		types[path.split(".").pop() || ""] || "text/html",
	);
	res.end(await readFile(`dist${path === "/" ? "/index.html" : path}`));
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const addr = server.address();
if (!addr || typeof addr === "string") throw Error();
const b = await chromium.launch({ channel: "chrome" });
try {
	const h = await b.newPage(),
		g = await b.newPage();
	h.setDefaultTimeout(7000);
	g.setDefaultTimeout(7000);
	await h.goto(`http://127.0.0.1:${addr.port}`);
	await h.locator("#host").setInputFiles("public/house.mp4");
	await h.click("#invite");
	await h.fill("#name", "Host");
	await h.fill("#alias", "Rehearsal");
	await h.fill("#hours", "1");
	await h.click("#create");
	const link = await h.inputValue("#link");
	await g.goto(link);
	await g.locator("#guest").setInputFiles("public/stage.mp4");
	await g.click("#encode");
	await g.waitForSelector("#approve");
	now += 3600001;
	let bytes = 0;
	g.on("request", (r) => {
		if (r.url().endsWith("/stage")) bytes += r.postDataBuffer()?.length || 0;
	});
	await g.click("#approve");
	await g
		.getByText(/expired or unavailable/i)
		.first()
		.waitFor();
	await h
		.getByText(/expired or unavailable/i)
		.first()
		.waitFor();
	assert.equal(bytes, 0);
	assert.equal(await g.locator("#approve").count(), 0);
	console.log(
		"Expired while reviewing. No stage request body. Both profiles denied.",
	);
} finally {
	await b.close();
	server.close();
}
