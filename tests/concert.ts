// Development-only review. The media files are never part of the release.
import { analyze, render } from "../src/compose";
import { plan } from "../src/director";
import { read } from "../src/media";
import { describeSound, find } from "../src/signal";

const el = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
	document.querySelector<T>(s) as T;
const [first, second] = document.querySelectorAll("video");
const play = el("#play"),
	inspect = el("#inspect"),
	pos = el<HTMLInputElement>("input"),
	status = el("[role=status]");
const crowd = location.hash === "#hands";
const start = crowd ? 1.8 : 0.4,
	length = crowd ? 4.5 : 6,
	focus = crowd ? 0.32 : 2.36;
const tracks = crowd ? ["12", "10"] : ["h16", "h15"];
pos.max = String(length);
el("#hands").setAttribute("aria-pressed", String(crowd));
el("#singer").setAttribute("aria-pressed", String(!crowd));
el("#hands").onclick = () => {
	location.hash = "hands";
};
el("#singer").onclick = () => {
	location.hash = "singer";
};
window.onhashchange = () => location.reload();
el("h1").textContent = crowd
	? "When the whole stadium sings."
	: "The second the camera slipped.";
el("#story").textContent = crowd
	? "Coldplay · A fan’s raised hands cross the stage. Another seat has a clear line of sight."
	: "Harry Styles · The singer slips out of frame mid-song. Watch the other fan’s recording carry the moment.";
const controller = new AbortController();
const urls: string[] = [];
function mount(video: HTMLVideoElement, file: Blob) {
	const url = URL.createObjectURL(file);
	urls.push(url);
	video.src = url;
	return new Promise<void>((resolve, reject) => {
		video.onloadeddata = () => resolve();
		video.onerror = () =>
			reject(Error("Video decoding failed. Try desktop Chrome."));
	});
}
window.onpagehide = () => {
	controller.abort();
	for (const u of urls) URL.revokeObjectURL(u);
};
function pause() {
	first.pause();
	second.pause();
	play.textContent = "Play both";
}
function show(t: number) {
	pos.value = String(t);
	el("output").textContent = `${t.toFixed(2)} s`;
}
function seek(t: number) {
	pause();
	first.currentTime = start + t;
	second.currentTime = t;
	show(t);
}
async function run() {
	status.textContent = "Reading two independent recordings on this device…";
	const [a, b] = await Promise.all(
		tracks.map(async (name) => {
			const res = await fetch(`/build/angles/${name}.mp4`);
			if (!res.ok) throw Error("These local evaluation files are unavailable.");
			const file = await res.blob();
			return { file, pcm: (await read(file)).pcm };
		}),
	);
	const query = describeSound(
		a.pcm.slice(Math.round(start * 8000), Math.round((start + length) * 8000)),
	);
	const hit = find(query, describeSound(b.pcm));
	if (hit.decision !== "candidate")
		throw Error("No reliable candidate. No cut was made.");
	const sources = [
		{ file: a.file, start, name: "Original", length, shift: 0 },
		{
			file: b.file,
			start: hit.offsetUs / 1e6,
			name: "Second camera",
			length,
			shift: 0,
		},
	];
	status.textContent = "Checking audio alignment across the selection…";
	const data = await analyze(sources, controller.signal);
	// The hands only partially block the frame. Deliberately choose the
	// verified second angle for this section, leaving timing checks intact.
	const shots = crowd
		? plan(
				data.scores,
				data.minimum,
				new Map([
					[0, 1],
					[5, 0],
				]),
			)
		: data.shots;
	if (
		!shots.some(
			(s) =>
				s.camera === 1 &&
				s.from * data.step <= focus &&
				s.to * data.step > focus,
		)
	)
		throw Error("The edit did not recover this frame.");
	const clip = await render(
		sources,
		shots,
		data.step,
		0,
		controller.signal,
		(v) => {
			status.textContent = `Building the local cut · ${Math.round(100 * v)}%`;
		},
	);
	await Promise.all([mount(first, a.file), mount(second, clip)]);
	el("#mode").textContent = crowd
		? "02 / Manual camera choice"
		: "02 / Automatic cut";
	const shot = shots.find((s) => s.camera === 1);
	if (!shot) throw Error("No usable second angle.");
	status.textContent =
		(crowd
			? "Manual camera choice. AFTERFRAME matched the audio."
			: "AFTERFRAME matched the audio and chose the cut.") +
		" Second camera from " +
		(shot.from * data.step).toFixed(2) +
		" to " +
		(shot.to * data.step).toFixed(2) +
		" s · " +
		data.timing.join(" · ");
	inspect.disabled = pos.disabled = play.disabled = false;
	seek(focus);
	inspect.onclick = () => {
		seek(focus);
		fromStart = true;
	};
	pos.oninput = () => {
		fromStart = false;
		seek(+pos.value);
	};
	let fromStart = true;
	function sync() {
		if (first.paused) return;
		const t = first.currentTime - start;
		if (t >= length - 0.02 || second.ended) {
			pause();
			show(length);
			play.textContent = "Replay";
			return;
		}
		if (!second.seeking && Math.abs(second.currentTime - t) > 0.075)
			second.currentTime = Math.max(0, t);
		show(t);
		requestAnimationFrame(sync);
	}
	play.onclick = async () => {
		if (!first.paused) {
			pause();
			return;
		}
		if (fromStart || +pos.value >= length - 0.03) seek(0);
		fromStart = false;
		try {
			await Promise.all([first.play(), second.play()]);
			play.textContent = "Pause";
			sync();
		} catch {
			pause();
			status.textContent =
				"Could not play both clips. Retry in desktop Chrome.";
		}
	};
}
run().catch((e) => {
	status.textContent = e.message;
});
