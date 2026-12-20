import {
	AudioBufferSink,
	AudioBufferSource,
	BufferTarget,
	CanvasSource,
	canEncodeAudio,
	canEncodeVideo,
	Mp4OutputFormat,
	Output,
} from "mediabunny";
import {
	audioQuality,
	type Metric,
	picture,
	plan,
	quality,
	type Shot,
} from "./director";
import { CanvasSink, open } from "./media";

import { verifyAlignment } from "./signal";
export type Source = {
	file: Blob;
	start: number;
	shift: number;
	length: number;
	name: string;
};
const covers = (s: Source, a: number, b: number) =>
	s.shift <= a + 1e-6 && s.shift + s.length >= b - 1e-6;
async function soundtrack(
	source: Source,
	offset: number,
	length: number,
	signal: AbortSignal,
) {
	const input = open(source.file);
	try {
		const track = await input.getPrimaryAudioTrack();
		if (
			!track ||
			!(await track.canDecode()) ||
			!covers(source, offset, offset + length)
		)
			throw Error("Choose a microphone covering the entire cut.");
		const start = source.start + offset - source.shift,
			end = start + length;
		const rate = await track.getSampleRate();
		if (rate > 96000 || rate < 8000)
			throw Error("Unsupported microphone sample rate.");
		const clip = new AudioBuffer({
			numberOfChannels: 1,
			sampleRate: rate,
			length: Math.floor(length * rate),
		});
		const samples = clip.getChannelData(0);
		let last = -1,
			copied = 0;
		for await (const { buffer, timestamp } of new AudioBufferSink(
			track,
		).buffers(start, end)) {
			signal.throwIfAborted();
			if (buffer.sampleRate !== rate) throw Error("Sound format changed.");
			const data = buffer.getChannelData(0);
			for (let i = 0; i < data.length; i++) {
				const t = timestamp + i / rate;
				const k = Math.floor((t - start) * rate + 1e-6);
				if (
					t >= start &&
					t + 1 / rate <= end &&
					k > last &&
					k < samples.length
				) {
					if (k - last > rate * 0.06) throw Error("Gap in soundtrack.");
					samples[k] = data[i];
					last = k;
					copied++;
				}
			}
		}
		if (copied < samples.length * 0.98) throw Error("Incomplete soundtrack.");
		return clip;
	} finally {
		input.dispose();
	}
}
export async function analyze(sources: Source[], signal: AbortSignal) {
	const length = sources[0].length;
	if (length > 15.001 || length < 2 || sources.length > 11)
		throw Error("Choose a shorter moment.");
	const count = Math.ceil(length * 2),
		step = length / count;
	const scores = Array.from({ length: count }, () =>
		sources.map(() => -Infinity),
	);
	const cues = Array.from({ length: count }, () => new Set<string>());
	const mics: number[] = [];
	const timing: string[] = [];
	const waves: Float32Array[] = [];
	const frames = sources.map(() => {
		const strip = document.createElement("canvas");
		strip.width = count * 96;
		strip.height = 64;
		return strip;
	});
	let reference: Float32Array | undefined;
	for (const [camera, source] of sources.entries()) {
		signal.throwIfAborted();
		mics.push(-Infinity);
		let clip: AudioBuffer;
		try {
			clip = await soundtrack(source, source.shift, source.length, signal);
			const context = new OfflineAudioContext(
				1,
				Math.floor(source.length * 8000),
				8000,
			);
			const player = context.createBufferSource();
			player.buffer = clip;
			player.connect(context.destination);
			player.start();
			const samples = (await context.startRendering()).getChannelData(0);
			waves[camera] = samples;
			if (camera === 0) reference = samples;
			else {
				const start = Math.round(source.shift * 8000);
				if (!reference) throw Error("Missing reference");
				const check = verifyAlignment(
					reference.subarray(start, start + samples.length),
					samples,
				);
				if (!check.reliable) throw Error("Timing uncertain");
				timing.push(
					`${source.name} · ${check.anchors} sound checks · ${Math.abs(check.offsetMs)} ms offset`,
				);
			}
		} catch {
			signal.throwIfAborted();
			if (camera === 0)
				throw Error("Cannot verify the original soundtrack. Try another clip.");
			timing.push(`${source.name} skipped · Could not confirm matching audio`);
			continue;
		}
		const input = open(source.file);
		try {
			const video = await input.getPrimaryVideoTrack();
			if (
				video &&
				(await video.canDecode()) &&
				!(await video.hasHighDynamicRange()) &&
				(await video.getDisplayWidth()) * (await video.getDisplayHeight()) <=
					3840 * 2160
			) {
				const sink = new CanvasSink(video, {
					width: 96,
					height: 64,
					fit: "cover",
					poolSize: 1,
				});
				const readings = new Map<number, Metric>();
				let prev: Uint8Array | undefined;
				const ticks = scores
					.map((_, i) => i)
					.filter((i) => covers(source, i * step, (i + 1) * step));
				const times = ticks.map(
					(i) => source.start + (i + 0.5) * step - source.shift,
				);
				let n = 0;
				for await (const frame of sink.canvasesAtTimestamps(times)) {
					signal.throwIfAborted();
					const tick = ticks[n++];
					if (!frame || frame.timestamp + frame.duration < times[n - 1] - 0.06)
						continue;
					const data = frame.canvas
						.getContext("2d")
						?.getImageData(0, 0, 96, 64).data;
					if (!data) continue;
					frames[camera]
						.getContext("2d")
						?.drawImage(frame.canvas, tick * 96, 0);
					const m = picture(data, 96, prev);
					prev = m.light;
					readings.set(tick, m);
				}
				const darkness = [...readings.values()]
					.map((r) => r.dark)
					.sort((a, b) => a - b);
				const baseline = darkness[Math.floor(darkness.length * 0.25)] ?? 0;
				for (const [i, r] of readings) {
					scores[i][camera] = quality(r, baseline);
					if (camera === 0) {
						if (r.dark > baseline + 0.14 || r.dark > 0.78)
							cues[i].add("possible obstruction");
						if (r.movement > 26) cues[i].add("sudden motion");
						if (r.detail < 2) cues[i].add("low detail");
						if (r.exposure > 0.45) cues[i].add("exposure");
					}
				}
			}
		} finally {
			input.dispose();
		}
		if (covers(source, 0, length)) {
			try {
				const pcm = clip.getChannelData(0);
				mics[camera] = audioQuality(pcm).score;
				if (camera === 0) {
					const levels = cues.map((_, i) =>
						audioQuality(
							pcm.subarray(
								Math.floor(i * step * clip.sampleRate),
								Math.floor((i + 1) * step * clip.sampleRate),
							),
						),
					);
					const peaks = levels.map((v) => Math.max(...v.levels));
					const median = [...peaks].sort((a, b) => a - b)[
						Math.floor(count / 2)
					];
					levels.forEach((v, i) => {
						if (v.clipped > 10) cues[i].add("clipped sound");
						if (peaks[i] > Math.max(0.025, median * 1.6))
							cues[i].add("loud sound");
					});
				}
			} catch {
				signal.throwIfAborted();
			}
		}
	}
	if (!scores.some((row) => row.slice(1).some(Number.isFinite)))
		throw Error(
			"No alternate view passed timing and video checks. Compare manually.",
		);
	const mic = mics.indexOf(Math.max(...mics));
	if (!Number.isFinite(mics[mic]))
		throw Error("No complete soundtrack. Try another recording.");
	const minimum = Math.ceil(1.5 / step);
	const shots = plan(scores, minimum);
	for (const s of shots.slice(1)) cues[s.from].add("camera change");
	return {
		scores,
		minimum,
		step,
		cues,
		mics,
		mic,
		shots,
		timing,
		frames,
		waves,
	};
}

export const sizes = {
	"Preview · 960 × 640": [960, 640],
	"Landscape · 720p": [1280, 720],
	"Landscape · 1080p": [1920, 1080],
	"Portrait · 720p": [720, 1280],
	"Portrait · 1080p": [1080, 1920],
	"Square · 1080": [1080, 1080],
} as const;
export async function render(
	sources: Source[],
	shots: Shot[],
	step: number,
	mic: number,
	signal: AbortSignal,
	progress: (v: number) => void,
	lo = 0,
	hi = sources[0].length,
	format: keyof typeof sizes = "Preview · 960 × 640",
	crop = false,
) {
	if (
		!(hi - lo >= 1.5 && lo >= 0 && hi <= sources[0].length && hi - lo <= 15.001)
	)
		throw Error("Keep at least 1.5 seconds.");
	const sound = await soundtrack(sources[mic], lo, hi - lo, signal);
	const canvas = document.createElement("canvas");
	const [width, height] = sizes[format];
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (
		!ctx ||
		!(await canEncodeVideo("avc", { width, height })) ||
		!(await canEncodeAudio("aac", {
			sampleRate: sound.sampleRate,
			numberOfChannels: 1,
		}))
	)
		throw Error(
			"Local editing needs H.264 and AAC export. Try desktop Chrome.",
		);
	const output = new Output({
		format: new Mp4OutputFormat(),
		target: new BufferTarget(),
	});
	const video = new CanvasSource(canvas, {
		codec: "avc",
		bitrate: Math.max(3000000, width * height * 4),
	});
	const audio = new AudioBufferSource({ codec: "aac", bitrate: 128000 });
	output.setMetadataTags({ creationTime: null });
	output.addVideoTrack(video);
	output.addAudioTrack(audio);
	await output.start();
	try {
		let cursor = lo;
		for (const shot of shots) {
			signal.throwIfAborted();
			const source = sources[shot.camera],
				start = Math.max(lo, step * shot.from),
				end = Math.min(hi, step * shot.to);
			if (end <= start) continue;
			if (Math.abs(cursor - start) > 1e-6 || !covers(source, start, end))
				throw Error("Missing camera coverage.");
			const input = open(source.file);
			try {
				const track = await input.getPrimaryVideoTrack();
				if (!track || (await track.hasHighDynamicRange()))
					throw Error("Unsupported camera.");
				const sink = new CanvasSink(track, {
					width,
					height,
					fit: crop ? "cover" : "contain",
					poolSize: 2,
				});
				const a = source.start + start - source.shift,
					b = a + end - start;
				let frames = 0;
				for await (const frame of sink.canvases(a, b)) {
					signal.throwIfAborted();
					if (frame.timestamp < a || frame.timestamp >= b) continue;
					const t = start + frame.timestamp - a;
					if (t - cursor > 0.1 || t < cursor - 0.1)
						throw Error("Camera timing gap. Choose another view.");
					ctx.fillStyle = "black";
					ctx.fillRect(0, 0, width, height);
					ctx.drawImage(frame.canvas, 0, 0);
					const from = frames ? t : start;
					const until = Math.min(end, t + frame.duration);
					if (until <= from) throw Error("Invalid video duration.");
					await video.add(from - lo, until - from);
					cursor = until;
					if (++frames % 8 === 0) progress((until - lo) / (hi - lo));
				}
				if (!frames || end - cursor > 0.1)
					throw Error("Incomplete camera coverage.");
				cursor = end;
			} finally {
				input.dispose();
			}
		}
		if (Math.abs(cursor - hi) > 1e-6) throw Error("Incomplete edit.");
		video.close();
		await audio.add(sound);
		audio.close();
		signal.throwIfAborted();
		await output.finalize();
		const bytes = output.target.buffer;
		if (!bytes) throw Error("No output.");
		return new Blob([bytes], { type: "video/mp4" });
	} catch (e) {
		if (output.state === "started") await output.cancel();
		throw e;
	}
}
