import { createHash, randomUUID } from "node:crypto";
import { approval, request, reusedRole } from "./contract";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export type Media = ReturnType<typeof approval.parse> & {
	id: string;
	binding: string;
	ready: boolean;
	removed: boolean;
};
export type RecordState = ReturnType<typeof request.parse> & {
	id: string;
	rev: number;
	binding: string;
	expires: number;
	closed: boolean;
	clips: Media[];
};
export interface Store {
	load(id: string): Promise<RecordState | undefined>;
	commit(room: RecordState): Promise<void>;
	put(room: RecordState, media: Media): Promise<string>;
	get(room: RecordState, media: Media): Promise<string>;
	verify(room: RecordState, media: Media): Promise<boolean>;
	remove(room: RecordState, media: Media): Promise<void>;
}
const reply = (status: number, data: Record<string, unknown> = {}) => ({
	status,
	data,
});
const deny = () => reply(403);
export async function coordinate(
	db: Store,
	path: string,
	secret: string,
	raw: string,
	now = Date.now,
) {
	if (!/^[0-9a-f]{64}$/.test(secret) || raw.length > 120000) return deny();
	const token = hash(secret);
	const body = JSON.parse(raw);
	if (path === "new") {
		const q = request.parse(body);
		if (q.owner !== secret) return deny();
		// A random owner key identifies retries without exposing the owner capability.
		const id = hash(`room:${secret}`)
			.slice(0, 32)
			.replace(/^(.{8})(.{4})(.{4})(.{4})(.*)$/, "$1-$2-$3-$4-$5");
		const prior = await db.load(id);
		if (prior)
			return prior.binding === hash(raw) && prior.expires > now()
				? reply(200, { id, expires: prior.expires })
				: reply(409);
		const expires = now() + q.hours * 3600000;
		await db.commit({
			...q,
			id,
			owner: token,
			invite: hash(q.invite),
			expires,
			binding: hash(raw),
			rev: 0,
			closed: false,
			clips: [],
		});
		return reply(200, { id, expires });
	}
	const [id, op] = path.split("/");
	if (!/^[a-f0-9-]{36}$/.test(id)) return deny();
	const r = await db.load(id);
	if (!r || r.expires <= now()) return deny();
	const save = async () => {
		await db.commit(r);
		return reply(200);
	};
	if (token === r.owner) {
		if (op === "results")
			return reply(200, {
				closed: r.closed,
				clips: r.clips
					.filter((c) => c.ready && !c.removed)
					.map(({ id, sha, length, shift, edit, save }) => ({
						edit,
						id,
						sha,
						length,
						shift,
						save,
					})),
			});
		if (op === "play") {
			const c = r.clips.find(
				(c) => c.id === body.clip && c.ready && !c.removed,
			);
			if (!c) return deny();
			return reply(200, { url: await db.get(r, c) });
		}
		if (op === "close" || op === "delete") {
			r.closed = true;
			if (op === "delete") {
				r.expires = now();
				r.name = r.alias = r.descriptor = "";
			}
			for (const c of r.clips)
				if (op === "delete" || !c.ready) c.removed = true;
			await db.commit(r);
			await Promise.all(
				r.clips.filter((c) => c.removed).map((c) => db.remove(r, c)),
			);
			return reply(200);
		}
	}
	if (token === r.invite && !r.closed) {
		if (op === "query") {
			const { alias, name, length, descriptor, edit, save, version, expires } =
				r;
			return reply(200, {
				alias,
				edit,
				name,
				length,
				descriptor,
				save,
				version,
				expires,
			});
		}
		if (op === "approve") {
			const a = approval.parse(body);
			if (
				a.shift + a.length > r.length ||
				(a.edit && !r.edit) ||
				(a.save && !r.save)
			)
				return reply(400);
			const grant = hash(a.grant),
				receipt = hash(a.receipt);
			if (reusedRole(r, grant, receipt)) return reply(409);
			const old = r.clips.find(
				(c) => c.grant === grant || c.receipt === receipt,
			);
			if (old)
				return !old.removed && old.binding === hash(raw)
					? reply(200)
					: reply(409);
			if (r.clips.length >= 10) return reply(429);
			r.clips.push({
				...a,
				id: randomUUID(),
				receipt,
				grant,
				binding: hash(raw),
				ready: false,
				removed: false,
			});
			return save();
		}
	}
	const c = r.clips.find(
		(c) => (op === "upload" ? c.grant : c.receipt) === token,
	);
	if (!c) return deny();
	if (op === "withdraw") {
		if (!c.removed) {
			c.removed = true;
			await db.commit(r);
		}
		await db.remove(r, c);
		return reply(200);
	}
	if (c.removed || r.closed) return deny();
	if (op === "upload")
		return c.ready
			? reply(200, { ready: true })
			: reply(200, {
					url: await db.put(r, c),
					checksum: Buffer.from(c.sha, "hex").toString("base64"),
				});
	if (op === "complete") {
		if (c.ready) return reply(200);
		if (!(await db.verify(r, c))) return reply(400);
		if (r.expires <= now()) return deny();
		c.ready = true;
		return save();
	}
	return deny();
}
