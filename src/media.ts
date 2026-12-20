import {
	ALL_FORMATS,
	AudioBufferSink,
	AudioBufferSource,
	BlobSource,
	BufferTarget,
	CanvasSink,
	CanvasSource,
	canEncodeAudio,
	canEncodeVideo,
	EncodedAudioPacketSource,
	type EncodedPacket,
	Input,
	Mp4OutputFormat,
	NullTarget,
	Output,
} from "mediabunny";
export function open(file: Blob) {
	return new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
}
export { CanvasSink };

function mix(buffer: AudioBuffer, data: Float32Array, k: number) {
	const l = buffer.getChannelData(0),
		r = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0);
	let sum = 0,
		left = 0,
		right = 0;
	for (let j = 0; j < l.length; j++) {
		sum += (l[j] + r[j]) ** 2;
		left += l[j] ** 2;
		right += r[j] ** 2;
	}

	for (let j = Math.max(0, -k); j < Math.min(l.length, data.length - k); j++)
		data[j + k] =
			sum < 0.2 * (left + right) ||
			Math.min(left, right) < 0.01 * Math.max(left, right)
				? left > right
					? l[j]
					: r[j]
				: (l[j] + r[j]) / 2;
}
export async function read(
	file: Blob,
	signal?: AbortSignal,
	remaining = 300,
	progress?: (data: Float32Array, ratio: number) => void,
) {
	signal?.throwIfAborted();
	const input = open(file);
	try {
		const duration = await input.computeDuration();
		if (duration > remaining && remaining < 300)
			throw Error("Batch exceeds 15 minutes.");
		if (!(duration >= 3 && duration <= 300))
			throw Error("Choose a recording between 3 seconds and 5 minutes.");
		const track = await input.getPrimaryAudioTrack();
		if (!track) throw Error("No readable sound. Try H.264 with AAC.");
		// Web Audio needs the whole input. Restrict it to short, small, single-track
		// clips, and never use it as an export path.
		if (!(await track.canDecode())) {
			if (
				file.size > 16 * 1024 * 1024 ||
				duration > 30 ||
				(await input.getAudioTracks()).length !== 1 ||
				(await track.getNumberOfChannels()) > 2
			)
				throw Error(
					"This browser can search single-track clips up to 30 seconds and 16 MiB. Try desktop Chrome for longer videos.",
				);
			const fallback = new OfflineAudioContext(1, 1, 8000);
			const decoded = await fallback.decodeAudioData(await file.arrayBuffer());
			if (
				Math.abs(decoded.duration - duration) > 0.1 ||
				decoded.sampleRate !== 8000
			)
				throw Error("Cannot verify audio timing in this browser.");
			const pcm = new Float32Array(decoded.length);
			mix(decoded, pcm, 0);
			return { duration, pcm };
		}
		const rate = await track.getSampleRate();
		if (rate > 96000) throw Error("Use audio up to 96 kHz.");
		// Keep only one ten-second mono block at the source rate. Place
		// decoded packets by timestamp, retaining silence in gaps.
		const pcm = new Float32Array(Math.ceil(duration * 8000));
		const block = rate * 10;
		const audio = new AudioBuffer({
			length: Math.min(block, Math.ceil(rate * duration)),
			sampleRate: rate,
			numberOfChannels: 1,
		});
		let data = audio.getChannelData(0);
		let base = 0;
		async function flush() {
			signal?.throwIfAborted();
			const start = (base / rate) * 8000;
			const n = Math.min(80000, pcm.length - start);
			if (n <= 0) return;
			const ctx = new OfflineAudioContext(1, n, 8000);
			const source = ctx.createBufferSource();
			source.buffer = audio;
			source.connect(ctx.destination);
			source.start();
			pcm.set((await ctx.startRendering()).getChannelData(0), start);
			progress?.(pcm, Math.min(1, (start + n) / pcm.length));
			base += block;
			data = audio.getChannelData(0);
			data.fill(0);
		}
		for await (const { buffer, timestamp } of new AudioBufferSink(
			track,
		).buffers()) {
			signal?.throwIfAborted();
			if (buffer.sampleRate !== rate || !Number.isFinite(timestamp))
				throw Error("Inconsistent audio timing.");
			const at = Math.round(timestamp * rate);
			if (progress && at % Math.round(rate / 2) < buffer.length)
				progress(pcm, Math.min(0.99, timestamp / duration));
			if (at >= Math.ceil(duration * rate)) continue;
			while (at >= base + block) await flush();
			if (at < base && base > 0) throw Error("Audio timeline moved backwards.");
			mix(buffer, data, at - base);
			if (at + buffer.length > base + block) {
				await flush();
				mix(buffer, data, at - base);
			}
		}
		await flush();
		return { duration, pcm };
	} finally {
		input.dispose();
	}
}
// Some WebKit AAC encoders emit several whole priming packets before t=0.
// Retain the packet spanning zero plus one decoder warm-up packet when it
// fits. Never shift the timeline or include samples from outside the trim.
export async function writeAudio(
	track: EncodedAudioPacketSource,
	buffer: AudioBuffer,
) {
	const packets: EncodedPacket[] = [];
	let config: EncodedAudioChunkMetadata | undefined;
	const encoder = new AudioBufferSource({
		codec: "aac",
		bitrate: 128000,
		onEncodedPacket(packet, meta) {
			if (meta?.decoderConfig) config = meta;
			packets.push(packet);
		},
	});
	const job = new Output({
		format: new Mp4OutputFormat(),
		target: new NullTarget(),
	});
	job.addAudioTrack(encoder);
	await job.start();
	try {
		await encoder.add(buffer);
		encoder.close();
		await job.finalize();
	} finally {
		if (job.state === "started") await job.cancel();
	}
	let first = 0;
	while (
		first + 1 < packets.length &&
		packets[first].timestamp <= -0.055 &&
		packets[first + 1].timestamp <= 0
	)
		first++;
	if (!packets.length || Math.abs(packets[first].timestamp) >= 0.06)
		throw Error("Cannot verify audio timing in this browser.");
	for (let i = first; i < packets.length; i++) {
		if (packets[i].timestamp >= buffer.duration) break;
		await track.add(packets[i], i === first ? config : undefined);
	}
	track.close();
}
export async function cut(
	file: Blob,
	start: number,
	end: number,
	progress?: (value: number) => void,
) {
	if (!(start >= 0 && end - start >= 3 && end - start <= 15.000001))
		throw Error("Select 3–15 seconds.");
	const input = open(file);
	try {
		const video = await input.getPrimaryVideoTrack(),
			audio = await input.getPrimaryAudioTrack();
		if (audio && !(await audio.canDecode()))
			throw Error(
				"Exact audio export is unavailable here. Try a recent browser on another device.",
			);
		if (
			!video ||
			!audio ||
			!(await video.canDecode()) ||
			(await video.hasHighDynamicRange())
		)
			throw Error("Choose SDR video with readable sound.");
		const width = await video.getDisplayWidth(),
			height = await video.getDisplayHeight();
		const rate = await audio.getSampleRate();
		if (
			width * height > 3840 * 2160 ||
			rate > 96000 ||
			!(await canEncodeVideo("avc", { width, height })) ||
			!(await canEncodeAudio("aac", { sampleRate: rate, numberOfChannels: 1 }))
		)
			throw Error("Cannot encode here. Try desktop Chrome or trim manually.");
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext("2d");
		if (!ctx) throw Error("Canvas unavailable");
		const output = new Output({
			format: new Mp4OutputFormat(),
			target: new BufferTarget(),
		});
		const v = new CanvasSource(canvas, { codec: "avc", bitrate: 4000000 });
		const a = new EncodedAudioPacketSource("aac");
		output.setMetadataTags({ creationTime: null });
		output.addVideoTrack(v);
		output.addAudioTrack(a);
		await output.start();
		try {
			let frames = 0;
			for await (const frame of new CanvasSink(video, { poolSize: 2 }).canvases(
				start,
				end,
			)) {
				if (frame.timestamp < start || frame.timestamp >= end) continue;
				ctx.drawImage(frame.canvas, 0, 0);
				await v.add(
					frame.timestamp - start,
					Math.min(frame.duration, end - frame.timestamp),
				);
				frames++;
				if (frames % 4 === 0)
					progress?.((frame.timestamp - start) / (end - start));
			}
			if (!frames) throw Error("Missing video frames");
			v.close();
			progress?.(1);
			const clip = new AudioBuffer({
				sampleRate: rate,
				length: Math.floor((end - start) * rate),
				numberOfChannels: 1,
			});
			const samples = clip.getChannelData(0);
			let copied = 0;
			for await (const { timestamp, buffer } of new AudioBufferSink(
				audio,
			).buffers(start, end)) {
				const data = buffer.getChannelData(0);
				for (let i = 0; i < data.length; i++) {
					const t = timestamp + i / rate;
					if (t >= start && t + 1 / rate <= end) {
						samples[Math.floor((t - start) * rate + 1e-6)] = data[i];
						copied++;
					}
				}
			}
			if (copied < samples.length * 0.98) throw Error("Incomplete soundtrack");
			await writeAudio(a, clip);
			await output.finalize();
			const bytes = output.target.buffer;
			if (!bytes || bytes.byteLength > 30 * 1024 * 1024)
				throw Error("Choose a shorter clip under 30 MiB.");
			return new Blob([bytes], { type: "video/mp4" });
		} catch (e) {
			if (output.state === "started") await output.cancel();
			throw e;
		}
	} finally {
		input.dispose();
	}
}
