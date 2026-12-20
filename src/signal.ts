import FFT from "fft.js";

const bands = 56;
export function describeSound(x: Float32Array) {
	const n = Math.floor((x.length - 512) / 80) + 1;
	if (n < 200) throw Error("Too little sound to check.");
	const fft = new FFT(512),
		bins = fft.createComplexArray(),
		frame = new Float32Array(512);
	const window = Float32Array.from(
		frame,
		(_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 511),
	);
	const data = new Float32Array(n * bands);
	let power = 0,
		clipped = 0;
	for (const v of x) {
		power += v * v;
		if (Math.abs(v) >= 0.999) clipped++;
	}
	if (power / x.length < 0.000001 || clipped > x.length * 0.1)
		throw Error(
			"Quiet or clipped audio. Choose a clearer passage or share manually.",
		);
	for (let t = 0; t < n; t++) {
		for (let i = 0; i < 512; i++) frame[i] = x[t * 80 + i] * window[i];
		fft.realTransform(bins, frame);
		let mean = 0;
		for (let j = 0; j < bands; j++) {
			let sum = 0;
			for (let k = 10 + j * 8; k < 18 + j * 8; k += 2)
				sum += Math.hypot(bins[k], bins[k + 1]);
			mean += data[t * bands + j] = Math.log1p(sum);
		}
		for (let j = 0; j < bands; j++) data[t * bands + j] -= mean / bands;
	}
	return data;
}
// Frame means already removed. Subtract per-band means in the dot product.
function corr(
	q: Float32Array,
	g: Float32Array,
	i: number,
	k: number,
	n: number,
	step = 1,
) {
	let xy = 0,
		xx = 0,
		yy = 0;
	const count = Math.ceil(n / step);
	for (let j = 0; j < bands; j++) {
		let a = 0,
			b = 0;
		for (let t = 0; t < n; t += step) {
			const x = q[(i + t) * bands + j],
				y = g[(k + t) * bands + j];
			a += x;
			b += y;
			xx += x * x;
			yy += y * y;
			xy += x * y;
		}
		xx -= (a * a) / count;
		yy -= (b * b) / count;
		xy -= (a * b) / count;
	}
	return Math.min(xx, yy) < 0.015 * count ? 0 : xy / Math.sqrt(xx * yy + 1e-10);
}
// Remove slowly changing microphone coloration and emphasize common onsets.
// Normalize each time step so a loud local shout cannot dominate a window.
function flux(x: Float32Array) {
	const out = new Float32Array(x.length);
	for (let t = 5 * bands; t < x.length; t += bands) {
		let energy = 0;
		for (let k = t; k < t + bands; k++) {
			const delta = x[k] - x[k - 5 * bands];
			out[k] = delta;
			energy += delta * delta;
		}
		const scale = 1 / Math.sqrt(0.15 + energy);
		for (let k = t; k < t + bands; k++) out[k] *= scale;
	}
	return out;
}
function onsetConsensus(
	q: Float32Array,
	g: Float32Array,
	i: number,
	k: number,
	size: number,
	margin = 0,
) {
	// Only materialize onset features near the winning overlap.
	const origin = Math.max(0, k - 29);
	const a = flux(q),
		b = flux(g.subarray(origin * bands, (k + 3 * size + margin + 24) * bands));
	return [0, 1, 2].map((part) => {
		const scores = [];
		// Compare the central peak with nearby wrong offsets on exactly the same support.
		const anchor = k + part * size;
		const left = Math.max(-margin, 29 + origin - anchor, 5 - i - part * size);
		const right = Math.max(
			-margin,
			i + part * size + size - q.length / bands,
			anchor + size + 24 - origin - b.length / bands,
		);
		for (let d = -24; d <= 24; d++)
			scores.push(
				(corr(
					a,
					b,
					i + part * size + left,
					anchor + left + d - origin,
					size - left - right,
				) +
					corr(
						q,
						g,
						i + part * size + left,
						anchor + left + d,
						size - left - right,
					)) /
					2,
			);
		const peak = Math.max(...scores);
		const background = scores.filter((_, j) => Math.abs(j - 24) > 6);
		const mean = background.reduce((x, y) => x + y, 0) / background.length;
		const variance =
			background.reduce((s, v) => s + (v - mean) ** 2, 0) / background.length;
		return peak > mean + 3 * Math.sqrt(variance + 0.0001)
			? scores.indexOf(peak) - 24
			: 99;
	});
}
// Score a fully covered query at the same 10 ms resolution used by find.
export function correlationAt(
	query: Float32Array,
	track: Float32Array,
	start: number,
) {
	if (
		!Number.isInteger(start) ||
		start < 0 ||
		query.length === 0 ||
		query.length % bands !== 0 ||
		start * bands + query.length > track.length
	)
		throw new RangeError("Query outside track");
	return corr(query, track, 0, start, query.length / bands);
}
export function find(q: Float32Array, g: Float32Array) {
	const m = q.length / bands,
		n = g.length / bands;
	const peaks: number[] = [];
	const minimum = Math.max(200, Math.ceil(m * 0.65));
	function score(d: number, step: number) {
		const i = Math.max(0, -d),
			k = Math.max(d, 0);
		return corr(q, g, i, k, Math.min(m - i, n - k), step);
	}
	let best = -1,
		offset = 0;
	for (let d = minimum - m; d <= n - minimum; d++) {
		const v = score(d, Math.max(1, Math.floor(m / 50)));
		peaks.push(v);
		if (v > best) {
			best = v;
			offset = d;
		}
	}
	const rival = peaks.reduce(
		(a, v, j) => (Math.abs(j + minimum - m - offset) > 30 ? Math.max(a, v) : a),
		0,
	);
	const scoreFull = n >= minimum ? score(offset, 1) : 0;
	const i = Math.max(0, -offset),
		k = Math.max(0, offset),
		size = Math.floor(Math.min(m - i, n - k) / 3);
	const residuals = [0, 1, 2].map((part) => {
		let peak = 0,
			shift = 0;
		for (let d = -12; d <= 12; d++) {
			const v = corr(
				q,
				g,
				i + part * size + 12,
				k + part * size + 12 + d,
				size - 24,
			);
			if (v > peak) {
				peak = v;
				shift = d;
			}
		}
		return peak > 0.37 ? shift : 99;
	});
	let residualUs = Math.max(...residuals.map(Math.abs)) * 10000;
	let decision =
		scoreFull < 0.5
			? "insufficient"
			: rival > best - 0.09 || residualUs > 30000
				? "ambiguous"
				: "candidate";
	let method = "spectral";
	if (decision === "insufficient" && size >= 90 && best - rival >= 0.09) {
		const shifts = onsetConsensus(q, g, i, k, size);
		let residual = Math.max(...shifts.map(Math.abs)) * 10000;
		// A short noisy anchor may need adjacent context. Reject contrary shifts
		// and require at least one independently resolved, unexpanded window.
		const wider =
			residual > 30000 &&
			m <= 500 &&
			shifts.some((x) => x !== 99) &&
			shifts.every((x) => x === 99 || Math.abs(x) <= 3);
		if (wider) {
			const broad = onsetConsensus(q, g, i, k, size, Math.floor(size / 2));
			residual = Math.max(...broad.map(Math.abs)) * 10000;
		}
		if (residual <= 30000) {
			decision = "candidate";
			method = wider ? "extended-onsets" : "onset-consensus";
			residualUs = residual;
		}
	}
	return {
		method,
		decision,
		offsetUs: offset * 10000,
		score: scoreFull,
		residualUs,
		peaks,
	};
}

// A second check on the exact aligned sound before a camera is eligible for
// editing. The search result is a hypothesis, including for remote guests.
export function verifyAlignment(reference: Float32Array, other: Float32Array) {
	const q = describeSound(reference),
		g = describeSound(other);
	const match = find(q, g);
	const frames = Math.min(q.length, g.length) / bands;
	const count = Math.max(3, Math.min(7, Math.floor(frames / 105)));
	const size = Math.floor(frames / count);
	const offsets: number[] = [];
	for (let k = 0; k < count; k++) {
		const start = k * size + 12;
		const values = Array.from({ length: 25 }, (_, d) =>
			corr(q, g, start, start + d - 12, size - 24),
		);
		const peak = Math.max(...values);
		const off = values.indexOf(peak);
		const rivals = values.filter((_, i) => Math.abs(i - off) > 5);
		const mean = rivals.reduce((a, b) => a + b, 0) / rivals.length;
		if (peak > 0.12 && peak > mean + 0.045) offsets.push((off - 12) * 10);
		else offsets.push(NaN);
	}
	const anchors = offsets
		.map((ms, i) => ({ ms, i }))
		.filter((x) => Number.isFinite(x.ms));
	const slopes = anchors
		.flatMap((x, i) =>
			anchors.slice(i + 1).map((y) => (y.ms - x.ms) / (y.i - x.i)),
		)
		.sort((a, b) => a - b);
	const driftMs = slopes.length
		? slopes[Math.floor(slopes.length / 2)] * (count - 1)
		: null;
	const reliable =
		match.decision === "candidate" &&
		Math.abs(match.offsetUs) <= 30000 &&
		anchors.length >= 3 &&
		anchors.every(({ ms }) => Math.abs(ms) <= 30) &&
		driftMs !== null &&
		Math.abs(driftMs) <= 30;
	return {
		reliable,
		anchors: anchors.length,
		driftMs,
		offsetMs: match.offsetUs / 1000,
	};
}
