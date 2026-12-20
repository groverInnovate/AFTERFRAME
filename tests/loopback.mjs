import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lab } from "../infra/loopback.mjs";

const template = JSON.parse(readFileSync("build/loopback/stack.json"));
const r = template.Resources;
const origin = "http://127.0.0.1:4179";
assert(!JSON.stringify(template).includes("CloudFront"));
assert(
	!r.Web &&
		!template.Parameters.LabHash &&
		template.Parameters.OriginToken.NoEcho,
);
assert.deepEqual(
	r.Media.Properties.CorsConfiguration.CorsRules[0].AllowedOrigins,
	process.env.AF_PHONE === "1"
		? [origin, "https://afterframe-mumbai.vercel.app"]
		: [origin],
);
assert(
	Object.values(r.Media.Properties.PublicAccessBlockConfiguration).every(
		Boolean,
	),
);
const token = "a".repeat(64);
let calls = 0;
const server = lab({ id: "abcdefghij", token }, async (url, options) => {
	calls++;
	assert.equal(
		url,
		"https://abcdefghij.execute-api.ap-south-1.amazonaws.com/v1/create",
	);
	assert.equal(options.headers["x-origin-token"], token);
	assert.equal(options.headers.cookie, undefined);
	assert.equal(options.redirect, "error");
	return new Response("{}");
});
await new Promise((resolve) => server.listen(4179, "127.0.0.1", resolve));
try {
	const post = (headers) =>
		fetch(origin + "/v1/create", {
			method: "POST",
			body: "{}",
			headers: {
				"x-afterframe": "1",
				"content-type": "application/json",
				...headers,
			},
		});
	const { request } = await import("node:http");
	const landing = await new Promise((resolve, reject) => {
		request(
			origin,
			{
				headers: {
					"sec-fetch-site": "cross-site",
					"sec-fetch-mode": "navigate",
					"sec-fetch-dest": "document",
				},
			},
			(res) => {
				res.resume();
				resolve(res.statusCode);
			},
		)
			.on("error", reject)
			.end();
	});
	assert.ok([200, 404].includes(landing));
	assert.equal((await post({})).status, 403);
	assert.equal((await post({ origin: "https://example.org" })).status, 403);
	assert.equal((await fetch(origin + "/loopback.json")).status, 404);
	for (const path of ["concert-house.mp4", "garba-stage.mp4", "house.mp4"])
		assert.equal((await fetch(origin + "/" + path)).status, 404);
	assert.equal(
		await (
			await post({ origin, cookie: "secret", "x-origin-token": "bad" })
		).text(),
		"{}",
	);
	assert.equal(calls, 1);
	console.log("Loopback guard and Mumbai template passed");
} finally {
	server.close();
}
