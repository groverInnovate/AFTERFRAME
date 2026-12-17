import assert from "node:assert/strict";
import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage();
	await p.goto("http://localhost:5173");
	const result = await p.evaluate(async () => {
		const { analyze, render } = await import("/src/compose.ts");
		const { open, CanvasSink, read } = await import("/src/media.ts");
		const { find, describeSound } = await import("/src/signal.ts");
		const sources = await Promise.all(
			["house", "stage"].map(async (name, i) => ({
				name,
				start: i ? 2.25 : 1,
				length: 8,
				shift: 0,
				file: await (await fetch(`/${name}.mp4`)).blob(),
			})),
		);
		const signal = new AbortController().signal;
		const r = await analyze(sources, signal);
		const out = await render(sources, r.shots, r.step, r.mic, signal, () => {});
		const input = open(out);
		async function light(blob, t) {
			const clip = open(blob);
			try {
				const frame = await new CanvasSink(
					await clip.getPrimaryVideoTrack(),
				).getCanvas(t);
				const pixels = frame.canvas
					.getContext("2d")
					.getImageData(300, 170, 360, 300).data;
				let sum = 0;
				for (let j = 0; j < pixels.length; j += 4) sum += pixels[j];
				return sum / (pixels.length / 4);
			} finally {
				clip.dispose();
			}
		}
		const { pcm } = await read(out);
		const hit = find(
			describeSound(pcm.slice(0, 62000)),
			describeSound((await read(sources[0].file)).pcm),
		);
		return {
			mic: r.mic,
			shots: r.shots,
			detected: r.cues[8].has("possible obstruction"),
			metadata: Object.keys(await input.getMetadataTags()),
			size: out.size,
			duration: await input.computeDuration(),
			before: await light(sources[0].file, 5),
			after: await light(out, 4),
			offset: hit.offsetUs,
			decision: hit.decision,
		};
	});
	console.log(result);
	assert.ok(
		result.detected &&
			result.shots.length === 3 &&
			result.shots[1].camera === 1,
	);
	assert.ok(result.after > result.before + 50);
	assert.equal(result.mic, 0);
	assert.equal(result.decision, "candidate");
	assert.ok(Math.abs(result.offset - 1000000) < 30000);
	assert.deepEqual(result.metadata, []);
	assert.ok(Math.abs(result.duration - 8) < 0.06);
} finally {
	await b.close();
}
