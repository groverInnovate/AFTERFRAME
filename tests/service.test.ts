import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test from "node:test";
import { service } from "../src/service";

const key = () => randomBytes(32).toString("hex");
test("scope, binding, withdrawal, closure and expiry", async (t) => {
	let now = 1;
	const server = createServer(service(() => now)).listen(0, "127.0.0.1");
	t.after(() => server.close());
	await new Promise((r) => server.once("listening", r));
	const addr = server.address();
	if (!addr || typeof addr === "string") throw Error();
	const api = (
		path: string,
		token: string,
		body: unknown = {},
		method = "POST",
	) =>
		fetch(`http://127.0.0.1:${addr.port}/v1/${path}`, {
			method,
			headers: { authorization: `Bearer ${token}`, "x-afterframe": "1" },
			body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body),
		});
	const owner = key(),
		invite = key();
	const req = {
		alias: "Test",
		name: "A",
		length: 8000000,
		descriptor: Buffer.alloc(794 * 56).toString("base64"),
		version: 1,
		hours: 1,
		save: false,
		owner,
		invite,
	};
	const r = await api("new", owner, req);
	assert.equal(r.status, 200);
	const { id } = await r.json();
	const call = (op: string, k: string, b?: unknown) => api(`${id}/${op}`, k, b);
	assert.equal((await call("query", invite)).status, 200);
	assert.equal((await call("results", invite)).status, 403);
	const other = key();
	const second = await api("new", other, {
		...req,
		owner: other,
		invite: key(),
	});
	assert.equal(second.status, 200);
	assert.equal((await call("results", other)).status, 403);
	const bytes = readFileSync("public/guard.mp4");
	const receipt = key(),
		grant = key();
	const c = {
		grant,
		receipt,
		revision: 1,
		consent: 1,
		shift: 0,
		length: 6000000,
		save: false,
		sha: createHash("sha256").update(bytes).digest("hex"),
		bytes: bytes.length,
		audio: true,
		type: "video/mp4",
	};
	assert.equal(
		(await call("approve", invite, { ...c, save: true })).status,
		400,
	);
	for (let i = 0; i < 2; i++)
		assert.equal((await call("approve", invite, c)).status, 200);
	for (const badGrant of [
		{ ...c, grant: invite, receipt: key() },
		{ ...c, grant: key(), receipt: owner },
		{ ...c, grant: receipt, receipt: key() },
		{ ...c, grant: key(), receipt: grant },
	])
		assert.equal((await call("approve", invite, badGrant)).status, 409);
	assert.equal((await call("approve", invite, { ...c, shift: 1 })).status, 409);
	assert.equal(
		(await call("stage", grant, Buffer.alloc(bytes.length))).status,
		400,
	);
	assert.equal((await call("stage", grant, bytes)).status, 200);
	assert.equal((await call("stage", grant, bytes)).status, 409);
	for (let i = 0; i < 2; i++)
		assert.equal((await call("complete", receipt)).status, 200);
	const { clips } = await (await call("results", owner)).json();
	assert.equal(clips.length, 1);
	assert.equal((await call("play", invite, { clip: clips[0].id })).status, 403);
	assert.deepEqual(
		Buffer.from(
			await (await call("play", owner, { clip: clips[0].id })).arrayBuffer(),
		),
		bytes,
	);
	assert.equal((await call("withdraw", receipt)).status, 200);
	assert.equal((await call("withdraw", receipt)).status, 200);
	assert.equal((await call("play", owner, { clip: clips[0].id })).status, 403);
	assert.equal((await call("complete", receipt)).status, 403);
	const damaged = Buffer.from("broken mp4");
	const bad = {
		...c,
		receipt: key(),
		grant: key(),
		bytes: damaged.length,
		sha: createHash("sha256").update(damaged).digest("hex"),
	};
	assert.equal((await call("approve", invite, bad)).status, 200);
	assert.equal((await call("stage", bad.grant, damaged)).status, 200);
	assert.equal((await call("complete", bad.receipt)).status, 400);
	assert.deepEqual((await (await call("results", owner)).json()).clips, []);
	const pending = { ...c, receipt: key(), grant: key() };
	assert.equal((await call("approve", invite, pending)).status, 200);
	assert.equal((await call("close", owner)).status, 200);
	assert.equal((await call("stage", pending.grant, bytes)).status, 403);
	assert.equal((await call("query", invite)).status, 403);
	assert.equal((await call("delete", owner)).status, 200);
	assert.equal((await call("results", owner)).status, 403);
	now += 3600001;
	assert.equal(
		(await api(`${(await second.json()).id}/results`, other)).status,
		403,
	);
});
test("rejects trailing bytes, truncated video and unknown metadata", async () => {
	const { validate } = await import("../src/service");
	const data = readFileSync("public/guard.mp4");
	assert.ok(await validate(data, 6000000));
	const tagged = Buffer.from(data);
	const index = tagged.indexOf(Buffer.from("©too", "latin1"));
	assert.ok(index > 0);
	tagged.write("©xyz", index, "latin1");
	for (const bad of [
		data.subarray(0, -1),
		Buffer.concat([data, Buffer.from("extra")]),
		tagged,
	]) {
		assert.ok(!(await validate(bad, 6000000)));
	}
});
