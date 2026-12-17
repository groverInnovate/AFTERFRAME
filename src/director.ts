// One tick is at most half a second. Scores never grant access to a source.
export type Reading = {
	detail: number;
	dark: number;
	exposure: number;
	movement: number;
	light: Uint8Array;
};
export function picture(
	pixels: Uint8ClampedArray,
	width: number,
	previous?: Uint8Array,
): Reading {
	const light = new Uint8Array(pixels.length / 4);
	const height = light.length / width;
	let detail = 0,
		dark = 0,
		motion = 0,
		extreme = 0,
		count = 0;
	for (let i = 0; i < light.length; i++) {
		const j = 4 * i;
		light[i] = (pixels[j] * 3 + pixels[j + 1] * 6 + pixels[j + 2]) / 10;
		const l = light[i];
		const x = i % width,
			y = Math.floor(i / width);
		if (
			x < width * 0.18 ||
			x >= width * 0.82 ||
			y < height * 0.16 ||
			y >= height * 0.84
		)
			continue;
		if (l < 42) dark++;
		if (l < 12 || l > 243) extreme++;
		if (previous) motion += Math.abs(l - previous[i]);
		detail += Math.min(
			90,
			Math.abs(l - light[i - 1]) + Math.abs(l - light[i - width]),
		);
		count++;
	}
	return {
		light,
		detail: detail / count,
		dark: dark / count,
		exposure: extreme / count,
		movement: motion / count,
	};
}
export type Metric = Omit<Reading, "light">;
export function quality(m: Metric, baseline: number) {
	// Favor continuity unless another view has a clear advantage.
	const loss = Math.max(0, m.dark - baseline - 0.09);
	return (
		Math.min(1, m.detail / 12) * 0.42 -
		m.exposure * 0.65 -
		loss * 2.8 -
		Math.min(1, m.movement / 45) * 0.28
	);
}
export function audioQuality(pcm: Float32Array) {
	let clipped = 0,
		energy = 0,
		silent = 0,
		peak = 0;
	const levels: number[] = [];
	for (let i = 0; i < pcm.length; i += 400) {
		let power = 0;
		for (const x of pcm.subarray(i, i + 400)) {
			power += x * x;
			if (Math.abs(x) >= 0.985) clipped++;
		}
		const rms = Math.sqrt(power / 400);
		if (rms < 0.002) silent++;
		energy += power;
		peak = Math.max(peak, rms);
		levels.push(rms);
	}
	const rms = Math.sqrt(energy / Math.max(1, pcm.length));
	const floor =
		[...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.15)] ?? 0;
	const score =
		Math.min(1, rms / 0.045) -
		Math.min(2, (clipped * 100) / pcm.length) -
		(silent / levels.length) * 0.75 -
		(0.4 * floor) / (peak + 0.001);
	return { score, levels, clipped };
}
export type Shot = { from: number; to: number; camera: number };
export function plan(
	scores: number[][],
	minimum: number,
	locks: Map<number, number> = new Map(),
) {
	const n = scores.length;
	if (!n || minimum < 1 || !Number.isInteger(minimum))
		throw Error("Invalid timeline");
	// Each prefix stores the optimal legal segmentation. The transition cost
	// discourages short cuts. A lock applies to the whole selected interval.
	const best = Array<number>(n + 1).fill(-Infinity);
	const last: Shot[] = [];
	best[0] = 0;
	for (let end = 1; end <= n; end++) {
		for (let c = 0; c < scores[0].length; c++) {
			let sum = 0;
			for (let start = end - 1; start >= 0; start--) {
				if (
					!Number.isFinite(scores[start][c]) ||
					(locks.has(start) && locks.get(start) !== c)
				)
					break;
				sum += scores[start][c] + (c === 0 ? 0.135 : 0);
				if (end - start < minimum) continue;
				const value = best[start] + sum - (start ? 0.38 : 0);
				if (value > best[end] + 1e-8) {
					best[end] = value;
					last[end] = { from: start, to: end, camera: c };
				}
			}
		}
	}
	if (!last[n])
		throw Error("This lock conflicts with coverage or minimum shot length.");
	const shots: Shot[] = [];
	for (let i = n; i > 0; i = last[i].from) shots.unshift(last[i]);
	return shots;
}
