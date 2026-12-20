import {
	BufferTarget,
	CanvasSource,
	EncodedAudioPacketSource,
	Mp4OutputFormat,
	Output,
} from "mediabunny";
import { CanvasSink, cut, open, read, writeAudio } from "./media";

// Exercise the same codecs, trimming and verification as guest sharing without
// opening the picker, requesting hardware permissions or fetching a video.
export async function checkDevice() {
	const screen = document.createElement("canvas");
	screen.width = 320;
	screen.height = 180;
	const ctx = screen.getContext("2d");
	if (!ctx) throw Error("Canvas unavailable.");
	const output = new Output({
		format: new Mp4OutputFormat(),
		target: new BufferTarget(),
	});
	const v = new CanvasSource(screen, { codec: "avc", bitrate: 250000 });
	const a = new EncodedAudioPacketSource("aac");
	output.addVideoTrack(v);
	output.addAudioTrack(a);
	await output.start();
	try {
		for (let i = 0; i < 48; i++) {
			ctx.fillStyle = "#ff9358";
			ctx.fillRect(0, 0, 320, 180);
			ctx.fillStyle = "#161616";
			ctx.fillRect(5 * i, 0, 35, 180);
			await v.add(i / 12, 1 / 12);
		}
		v.close();
		const tone = new AudioBuffer({
			sampleRate: 48000,
			length: 192000,
			numberOfChannels: 1,
		});
		const data = tone.getChannelData(0);
		for (let i = 0; i < data.length; i++)
			data[i] = 0.12 * Math.sin((i * Math.PI) / 80);
		await writeAudio(a, tone);
		await output.finalize();
		const sample = output.target.buffer;
		if (!sample) throw Error("Encoding failed.");
		const trim = await cut(new Blob([sample]), 0.25, 3.75);
		const { pcm, duration } = await read(trim);
		const input = open(trim);
		try {
			const track = await input.getPrimaryVideoTrack();
			if (
				!track ||
				!(await new CanvasSink(track).getCanvas(1)) ||
				Math.abs(duration - 3.5) >= 0.06 ||
				!pcm.some((x) => x > 0.025)
			)
				throw Error("Preview verification failed.");
		} finally {
			input.dispose();
		}
	} finally {
		if (output.state === "started") await output.cancel();
	}
}
