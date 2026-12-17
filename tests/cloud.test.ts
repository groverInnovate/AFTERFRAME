import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { coordinate, type RecordState, type Store } from "../src/cloud";

const key = () => randomBytes(32).toString("hex");
test("cloud coordination binds capabilities, revocation and immutable objects", async () => {
	let state: RecordState | undefined;
	let now = 1000;
	const store: Store = {
		async load() {
			return state && structuredClone(state);
		},
		async commit(next) {
			assert.equal(next.rev, state?.rev ?? 0);
			state = structuredClone({ ...next, rev: next.rev + 1 });
		},
		async put() {
			return "upload";
		},
		async get() {
			return "read";
		},
		async verify() {
			return true;
		},
		async remove() {},
	};
	const owner = key(),
		invite = key(),
		grant = key(),
		receipt = key();
	const call = (path: string, k: string, body: object = {}) =>
		coordinate(store, path, k, JSON.stringify(body), () => now);
	const input = {
		owner,
		invite,
		alias: "Sample",
		name: "Host",
		hours: 1,
		save: true,
		version: 1,
		length: 8000000,
		descriptor: Buffer.alloc(794 * 56).toString("base64"),
	};
	const room = await call("new", owner, input);
	assert.equal(room.status, 200);
	const id = room.data.id;
	assert.equal((await call("new", owner, input)).data.id, id);
	assert.equal((await call(`${id}/results`, invite)).status, 403);
	assert.equal((await call(`${id}/query`, invite)).data.owner, undefined);
	const c = {
		grant,
		receipt,
		revision: 1,
		consent: 1,
		shift: 0,
		length: 6000000,
		save: false,
		sha: key(),
		bytes: 5000,
		audio: true,
		type: "video/mp4",
	};
	assert.equal(
		(await call(`${id}/approve`, invite, { ...c, save: true, edit: true }))
			.status,
		400,
	);
	assert.equal((await call(`${id}/approve`, invite, c)).status, 200);
	assert.equal(
		(await call(`${id}/approve`, invite, { ...c, save: true })).status,
		409,
	);
	for (const badGrant of [
		{ ...c, grant: invite, receipt: key() },
		{ ...c, grant: key(), receipt: owner },
		{ ...c, grant: receipt, receipt: key() },
		{ ...c, grant: key(), receipt: grant },
	])
		assert.equal((await call(`${id}/approve`, invite, badGrant)).status, 409);
	assert.equal((await call(`${id}/upload`, invite)).status, 403);
	assert.equal((await call(`${id}/upload`, grant)).data.url, "upload");
	assert.equal((await call(`${id}/complete`, receipt)).status, 200);
	assert.equal((await call(`${id}/complete`, receipt)).status, 200);
	const clip = state?.clips[0].id;
	assert.equal((await call(`${id}/play`, owner, { clip })).data.url, "read");
	assert.equal((await call(`${id}/withdraw`, receipt)).status, 200);
	assert.equal((await call(`${id}/withdraw`, receipt)).status, 200);
	assert.equal((await call(`${id}/play`, owner, { clip })).status, 403);
	assert.equal((await call(`${id}/complete`, receipt)).status, 403);
	now += 3600000;
	assert.equal((await call(`${id}/results`, owner)).status, 403);
});
