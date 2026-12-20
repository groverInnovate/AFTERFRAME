import { correlationAt, describeSound, find, verifyAlignment } from "../signal";
export type Case = "shared" | "repeated" | "different";
export const rate = 8000;

// A reproducible mallet phrase, with a little noise and a second microphone.
// Keep this independent of workspace recordings, guest links and credentials.
function phrase(seed: number) {
	let state = seed;
	const noise = () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	};
	const data = new Float32Array(rate * 8);
	for (let t = 0; t < 7.92; t += 0.14 + noise() * 0.39) {
		const f =
			196 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][Math.floor(noise() * 8)] / 12);
		const gain = 0.15 + noise() * 0.31;
		for (
			let i = Math.floor(t * rate), k = 0;
			i < data.length && k < rate * 0.8;
			i++, k++
		) {
			const x = k / rate,
				w = x * f * 2 * Math.PI;
			data[i] +=
				gain *
				Math.min(1, x * 300) *
				(Math.exp(-7 * x) * (Math.sin(w) + 0.3 * Math.sin(2 * w)) +
					0.27 * Math.exp(-22 * x) * Math.sin(3.02 * w) +
					0.32 * Math.exp(-65 * x) * (noise() - 0.5));
		}
	}
	return data;
}
export const host = phrase(37);
export const features = describeSound(host);
export const bytes = Uint8Array.from(features, (x) =>
	Math.max(0, Math.min(255, Math.round(x * 24) + 128)),
);
const query = Float32Array.from(bytes, (x) => (x - 128) / 24);
export function experiment(mode: Case) {
	const track = new Float32Array(rate * (mode === "repeated" ? 19 : 11));
	const take = mode === "different" ? phrase(5001) : host;
	for (const offset of mode === "repeated" ? [1.25, 10] : [1.25]) {
		for (let i = 0; i < take.length; i++)
			track[Math.round(offset * rate) + i] =
				take[i] * 0.74 + (take[i - 373] || 0) * 0.17;
	}
	let seed = 11;
	for (let i = 0; i < track.length; i++) {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		track[i] += (seed / 4294967296 - 0.5) * 0.023;
	}
	const descriptor = describeSound(track);
	const hit = find(query, descriptor);
	const max = (descriptor.length - query.length) / 56;
	const frame = Math.round(hit.offsetUs / 10000);
	const check =
		hit.decision === "candidate" && frame >= 0 && frame <= max
			? verifyAlignment(
					host,
					track.subarray(frame * 80, frame * 80 + host.length),
				)
			: null;
	return {
		track,
		hit,
		max,
		frame,
		check,
		score: (at: number) => correlationAt(query, descriptor, at),
	};
}
