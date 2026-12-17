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
	Input,
	Mp4OutputFormat,
	Output,
} from "mediabunny";
export function open(file: Blob) {
	return new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
}
export { CanvasSink };
export async function read(file: Blob) {
	const input = open(file);
	try {
		const duration = await input.computeDuration();
		if (!(duration >= 3 && duration <= 300))
			throw Error("Choose a recording between 3 seconds and 5 minutes.");
		const track = await input.getPrimaryAudioTrack();
		if (!track || !(await track.canDecode()))
			throw Error("No readable sound. Try H.264 with AAC.");
		const rate = await track.getSampleRate();
		if (rate > 96000) throw Error("Use audio up to 96 kHz.");
		const ctx = new OfflineAudioContext(1, Math.ceil(duration * 8000), 8000);
		const audio = new AudioBuffer({
			length: Math.ceil(rate * duration),
			sampleRate: rate,
			numberOfChannels: 1,
		});
		const data = audio.getChannelData(0);
		for await (const { buffer, timestamp } of new AudioBufferSink(
			track,
		).buffers()) {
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
			const k = Math.round(timestamp * rate);
			for (let j = 0; j < l.length; j++)
				data[j + k] =
					sum < 0.2 * (left + right) ||
					Math.min(left, right) < 0.01 * Math.max(left, right)
						? left > right
							? l[j]
							: r[j]
						: (l[j] + r[j]) / 2;
		}
		const source = ctx.createBufferSource();
		source.buffer = audio;
		source.connect(ctx.destination);
		source.start();
		return { duration, pcm: (await ctx.startRendering()).getChannelData(0) };
	} finally {
		input.dispose();
	}
}
export async function cut(file: Blob, start: number, end: number) {
	if (!(start >= 0 && end - start >= 3 && end - start <= 15.000001))
		throw Error("Select 3–15 seconds.");
	const input = open(file);
	try {
		const video = await input.getPrimaryVideoTrack(),
			audio = await input.getPrimaryAudioTrack();
		if (
			!video ||
			!audio ||
			!(await video.canDecode()) ||
			!(await audio.canDecode()) ||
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
		const a = new AudioBufferSource({ codec: "aac", bitrate: 128000 });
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
			}
			if (!frames) throw Error("Missing video frames");
			v.close();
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
			await a.add(clip);
			a.close();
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
