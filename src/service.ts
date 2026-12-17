import { createHash, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { approval, request } from "./contract";

const hash = (s: string | Buffer) =>
	createHash("sha256").update(s).digest("hex");
type Item = ReturnType<typeof approval.parse> & {
	id: string;
	data?: Buffer;
	ready?: boolean;
	removed?: boolean;
	binding: string;
};
type Room = ReturnType<typeof request.parse> & {
	expires: number;
	closed: boolean;
	clips: Item[];
	id: string;
	binding: string;
};
export async function validate(data: Buffer, length: number) {
	const input = new Input({
		formats: ALL_FORMATS,
		source: new BufferSource(data),
	});
	try {
		const tracks = await input.getTracks(),
			v = await input.getPrimaryVideoTrack(),
			a = await input.getPrimaryAudioTrack();
		return (
			tracks.length === 2 &&
			v &&
			a &&
			(await v.getCodec()) === "avc" &&
			(await a.getCodec()) === "aac" &&
			(await v.getDisplayWidth()) * (await v.getDisplayHeight()) <=
				3840 * 2160 &&
			Math.abs((await input.computeDuration()) - length / 1e6) < 0.06
		);
	} finally {
		input.dispose();
	}
}
export function service(now = Date.now) {
	const rooms = new Map<string, Room>();
	function purge() {
		for (const [id, r] of rooms) if (r.expires <= now()) rooms.delete(id);
	}
	setInterval(purge, 30000).unref();
	let minute = 0,
		count = 0;
	return async (req: IncomingMessage, res: ServerResponse) => {
		res.setHeader("Cache-Control", "no-store");
		res.setHeader("Content-Type", "application/json");
		const end = (code: number, data: unknown = {}) => {
			res.statusCode = code;
			res.end(JSON.stringify(data));
		};
		try {
			purge();
			if (minute !== Math.floor(now() / 60000)) {
				minute = Math.floor(now() / 60000);
				count = 0;
			}
			if (++count > 500) return end(429);
			if (
				req.method !== "POST" ||
				req.headers["x-afterframe"] !== "1" ||
				(req.headers.origin &&
					req.headers.origin !== `http://${req.headers.host}`)
			)
				return end(403);
			const [, , id, op] = req.url?.split("/") ?? [];
			const token = hash(
				req.headers.authorization?.replace(/^Bearer /, "") ?? "",
			);
			const limit = op === "stage" ? 30 * 1024 * 1024 : 120000;
			const parts: Buffer[] = [];
			let size = 0;
			for await (const chunk of req) {
				size += chunk.length;
				if (size > limit) return end(413);
				parts.push(chunk);
			}
			const body = Buffer.concat(parts);
			const data = op === "stage" ? {} : JSON.parse(body.toString());
			purge();
			if (id === "new") {
				const q = request.parse(data);
				if (token !== hash(q.owner)) return end(403);
				const existing = [...rooms.values()].find((r) => r.owner === token);
				if (existing)
					return existing.binding === hash(body)
						? end(200, { id: existing.id, expires: existing.expires })
						: end(409);
				if (rooms.size >= 12) return end(429);
				const room = {
					...q,
					id: randomUUID(),
					owner: token,
					invite: hash(q.invite),
					expires: now() + q.hours * 3600000,
					closed: false,
					clips: [],
					binding: hash(body),
				};
				rooms.set(room.id, room);
				return end(200, { id: room.id, expires: room.expires });
			}
			const r = rooms.get(id);
			if (!r) return end(403);
			const owner = r.owner === token,
				guest = r.invite === token && !r.closed;
			if (owner) {
				if (op === "delete") {
					rooms.delete(id);
					return end(200);
				}
				if (op === "close") {
					r.closed = true;
					for (const c of r.clips)
						if (!c.ready) {
							c.data = undefined;
							c.removed = true;
						}
					return end(200);
				}
				if (op === "results")
					return end(200, {
						closed: r.closed,
						clips: r.clips
							.filter((c) => c.ready && !c.removed)
							.map(({ id, shift, length, save, sha }) => ({
								id,
								shift,
								length,
								save,
								sha,
							})),
					});
				if (op === "play") {
					const c = r.clips.find(
						(c) => c.id === data.clip && c.ready && !c.removed,
					);
					if (!c?.data) return end(403);
					res.setHeader("Content-Type", "video/mp4");
					res.end(c.data);
					return;
				}
			}
			if (guest && op === "query") {
				const { alias, name, descriptor, length, expires, save, version } = r;
				return end(200, {
					alias,
					name,
					descriptor,
					length,
					expires,
					save,
					version,
				});
			}
			if (guest && op === "approve") {
				const a = approval.parse(data);
				if (a.shift + a.length > r.length || (a.save && !r.save))
					return end(400);
				const receipt = hash(a.receipt),
					grant = hash(a.grant);
				const old = r.clips.find(
					(c) => c.receipt === receipt || c.grant === grant,
				);
				if (old)
					return old.binding === hash(body) && !old.removed
						? end(200)
						: end(409);
				if (
					r.clips.length >= 10 ||
					[...rooms.values()]
						.flatMap((r) => r.clips)
						.reduce((n, c) => n + (c.removed ? 0 : c.bytes), a.bytes) >
						120 * 1024 * 1024
				)
					return end(429);
				r.clips.push({
					...a,
					receipt,
					grant,
					binding: hash(body),
					id: randomUUID(),
				});
				return end(200);
			}
			const c = r.clips.find((c) =>
				op === "stage" ? c.grant === token : c.receipt === token,
			);
			if (!c || c.removed) return end(403);
			if (op === "withdraw") {
				c.removed = true;
				c.data = undefined;
				return end(200);
			}
			if (r.closed) return end(403);
			if (op === "stage") {
				if (c.data) return end(409);
				if (c.bytes !== body.length || hash(body) !== c.sha) return end(400);
				c.data = body;
				return end(200);
			}
			if (op === "complete" && c.data) {
				if (c.ready) return end(200);
				if (!(await validate(c.data, c.length))) return end(400);
				if (r.closed || r.expires <= now() || !rooms.has(id) || c.removed)
					return end(403);
				c.ready = true;
				return end(200);
			}
			end(403);
		} catch {
			end(400);
		}
	};
}
