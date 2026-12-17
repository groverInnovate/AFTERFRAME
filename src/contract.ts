import { z } from "zod";

const text = z.string().trim().min(1).max(60);
const duration = z.int().min(3000000).max(15000000);
const secret = z.string().regex(/^[a-f0-9]{64}$/);
export const request = z
	.strictObject({
		alias: text,
		name: text,
		length: duration,
		descriptor: z.string().base64().max(112000),
		version: z.literal(1),
		hours: z.int().min(1).max(24),
		save: z.boolean(),
		edit: z.boolean().default(false),
		owner: secret,
		invite: secret,
	})
	.refine(
		(r) =>
			r.owner !== r.invite &&
			(!r.edit || r.save) &&
			Buffer.from(r.descriptor, "base64").length ===
				(Math.floor((Math.round(r.length * 0.008) - 512) / 80) + 1) * 56,
	);
export const approval = z
	.strictObject({
		receipt: secret,
		grant: secret,
		revision: z.literal(1),
		consent: z.literal(1),
		shift: z.int().nonnegative(),
		length: duration,
		save: z.boolean(),
		edit: z.boolean().default(false),
		sha: secret,
		bytes: z
			.int()
			.positive()
			.max(30 * 1024 * 1024),
		audio: z.literal(true),
		type: z.literal("video/mp4"),
	})
	.refine((c) => c.receipt !== c.grant && (!c.edit || c.save));

// Compare hashes only. Same-role retries are handled by immutable body bindings.
export function reusedRole(
	room: {
		owner: string;
		invite: string;
		clips: { grant: string; receipt: string }[];
	},
	grant: string,
	receipt: string,
) {
	return (
		[room.owner, room.invite].some((key) => key === grant || key === receipt) ||
		room.clips.some((c) => c.grant === receipt || c.receipt === grant)
	);
}
