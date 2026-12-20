// Burst protection within one warm function. The shared API Gateway also
// throttles requests across instances. Neither control is a spending cap.
import { createHmac, randomBytes } from "node:crypto";
export function createLimiter() {
	const salt = randomBytes(32);
	const counts = new Map<string, { end: number; hits: number }>();
	function accept(bucket: string, max: number, seconds: number, now: number) {
		let state = counts.get(bucket);
		if (!state || now >= state.end) {
			if (counts.size >= 4096) {
				for (const [k, s] of counts) if (now >= s.end) counts.delete(k);
				if (counts.size >= 4096 && !state) return false;
			}
			state = { end: now + seconds * 1000, hits: 0 };
			counts.set(bucket, state);
		}
		return ++state.hits <= max;
	}
	return (ip: string, route: string, now = Date.now()) => {
		const op = route.split("/").pop();
		if (op === "withdraw" || op === "delete" || op === "close") return true;
		const tag = createHmac("sha256", salt).update(ip).digest("hex");
		if (!accept(tag, 100, 60, now)) return false;
		if (op === "new")
			return accept(tag + "/new", 5, 600, now) && accept("new", 30, 600, now);
		if (op === "upload" || op === "play")
			return accept(tag + "/" + op, 24, 600, now) && accept(op, 100, 600, now);
		return true;
	};
}
