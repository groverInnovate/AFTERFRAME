import "./style.css";
import DSP from "./dsp?worker&inline";
import { CanvasSink, open, read } from "./media";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
	document.querySelector<T>(s) as T;
const main = $("main");
const urls: string[] = [];
function url(file: Blob) {
	const u = URL.createObjectURL(file);
	urls.push(u);
	return u;
}
function note(s: unknown = "") {
	$("footer").textContent = String(s);
}
function show(html: string) {
	for (const v of document.querySelectorAll("video")) v.pause();
	for (const u of urls.splice(0)) URL.revokeObjectURL(u);
	main.innerHTML = html;
	note();
}
function click(s: string, fn: () => unknown) {
	$(s).onclick = () => Promise.resolve().then(fn).catch(note);
}
function picker(
	id: string,
	label: string,
	cb: (files: File[]) => Promise<void>,
) {
	const el = $<HTMLInputElement>(`#${id}`);
	el.setAttribute("aria-label", label);
	el.onchange = () => {
		const files = Array.from(el.files ?? []);
		el.value = "";
		if (files.length) cb(files).catch(note);
	};
}
let worker = new DSP();
function processSound<T>(pcm: Float32Array, query?: Float32Array) {
	return new Promise<T>((resolve, reject) => {
		worker.onmessage = (e) =>
			e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
		worker.onerror = () => reject(Error("Sound check interrupted. Try again."));
		worker.postMessage({ pcm, query });
	});
}
type Clip = { file: Blob; start: number; length: number };
type Hit = { offsetUs: number; score: number; decision: string };
const time = (n: number) => `${n.toFixed(2)} s`;
function home() {
	show(`<section><figure><video muted playsinline src="/house.mp4#t=5"></video></figure>
<div class=row><small>01　/　HOUSE</small><input aria-label="Sample time" type=range min=0 max=10 step=.01 value=5><output>5.00 s</output></div></section>
<aside><em>Sample event　/　Shadow theatre</em><h1>Someone else may have filmed it.</h1>
<label class="pick primary">Find my moment<input id=host type=file accept="video/*,audio/*"></label><button id=demo>Try the demo</button><p>Choose a recording to start. Your original stays on this device.</p></aside>`);
	const range = $<HTMLInputElement>("input");
	range.oninput = () => {
		$<HTMLVideoElement>("video").currentTime = +range.value;
		$("output").textContent = time(+range.value);
	};
	picker("host", "Find my moment", async ([file]) => {
		note("Reading sound locally…");
		const data = await read(file);
		edit(file, data);
	});
	click("#demo", async () => {
		note("Checking the sample soundtrack…");
		const [file, other] = await Promise.all(
			["house", "stage"].map(async (n) => (await fetch(`/${n}.mp4`)).blob()),
		);
		const query = await processSound<Float32Array>(
			(await read(file)).pcm.slice(8000, 72000),
		);
		const hit = await processSound<Hit>((await read(other)).pcm, query);
		if (hit.decision !== "candidate") throw Error("Sample could not align.");
		player(
			{ file, start: 1, length: 8 },
			{ file: other, start: hit.offsetUs / 1e6, length: 8 },
			true,
		);
	});
}
function edit(
	file: Blob,
	{ duration, pcm }: { duration: number; pcm: Float32Array },
) {
	show(`<section><video playsinline controls></video><canvas width=720 height=128></canvas>
<label>In <output id=a></output><input type=range id=left min=0 step=.01></label>
<label>Out <output id=b></output><input type=range id=right min=3 step=.01></label></section>
<aside><em>01　/　Original</em><h1>Mark the moment</h1><p>Choose 3–15 seconds with distinctive sound.</p><button id=local class=primary>Check on this device</button></aside>`);
	const video = $<HTMLVideoElement>("video");
	video.src = url(file);
	const l = $<HTMLInputElement>("#left"),
		r = $<HTMLInputElement>("#right");
	l.max = String(duration - 3);
	r.max = String(duration);
	l.value = String(Math.max(0, (duration - 8) / 2));
	r.value = String(Math.min(duration, +l.value + 8));
	function update(left: boolean) {
		if (left)
			r.value = String(
				Math.max(+l.value + 3, Math.min(+l.value + 15, +r.value)),
			);
		else
			l.value = String(
				Math.max(+r.value - 15, Math.min(+r.value - 3, +l.value)),
			);
		$("#a").textContent = time(+l.value);
		$("#b").textContent = time(+r.value);
		video.currentTime = left ? +l.value : +r.value;
	}
	l.oninput = () => update(true);
	r.oninput = () => update(false);
	update(true);
	const canvas = $<HTMLCanvasElement>("canvas"),
		ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#ffb561";
		for (let i = 0; i < 720; i += 3) {
			let h = 1;
			for (
				let j = Math.floor((i * pcm.length) / 720);
				j < ((i + 3) * pcm.length) / 720;
				j++
			)
				h = Math.max(h, Math.abs(pcm[j]) * 46);
			ctx.fillRect(i, 100 - h, 2, h * 2);
		}
		const input = open(file);
		void (async () => {
			try {
				const track = await input.getPrimaryVideoTrack();
				if (!track) return;
				const sink = new CanvasSink(track, {
					width: 120,
					height: 72,
					fit: "cover",
				});
				for (let i = 0; i < 6 && canvas.isConnected; i++) {
					const frame = await sink.getCanvas((duration * (i + 0.5)) / 6);
					if (frame) ctx.drawImage(frame.canvas, i * 120, 0);
				}
			} finally {
				input.dispose();
			}
		})().catch(() => note("Filmstrip unavailable. Use the waveform."));
	}
	click("#local", async () => {
		const start = +l.value,
			length = +r.value - start;
		const query = await processSound<Float32Array>(
			pcm.slice(Math.round(start * 8000), Math.round(+r.value * 8000)),
		);
		scan(query, length, (guest, shift) =>
			player({ file, start: start + shift, length: guest.length }, guest),
		);
	});
}
function scan(
	query: Float32Array,
	length: number,
	done: (guest: Clip, shift: number) => void,
) {
	show(
		`<aside><em>Local search　/　${time(length)}</em><h1>Find another view</h1><p>Your videos stay here until you approve a clip.</p><label class="pick primary">Check my videos<input id=guest type=file multiple accept="video/*"></label><p>Up to 10 videos, 5 min each, 15 min total. Cloud items may download first.</p><div id=progress></div><div id=list></div></aside>`,
	);
	picker("guest", "Check my videos", async (files) => {
		if (files.length > 10) throw Error("Choose at most 10 files.");
		const input = $<HTMLInputElement>("#guest");
		input.disabled = true;
		let total = 0,
			paused = false,
			cancel = false;
		const hits: { file: File; hit: Hit; duration: number }[] = [];
		$("#progress").innerHTML =
			"<div class=row><button id=pause>Pause</button><button id=cancel>Cancel</button></div>";
		click("#pause", () => {
			paused = !paused;
			$("#pause").textContent = paused ? "Resume" : "Pause";
		});
		click("#cancel", () => {
			cancel = true;
			worker.terminate();
			worker = new DSP();
			scan(query, length, done);
		});
		$("#list").replaceChildren();
		for (const [i, file] of files.entries()) {
			while (paused && !cancel) await new Promise((r) => setTimeout(r, 100));
			if (cancel) return;
			note(`Checking ${i + 1} of ${files.length}`);
			try {
				const { pcm, duration } = await read(file);
				if (cancel) return;
				total += duration;
				if (total > 900) throw Error("Batch exceeds 15 minutes.");
				const hit = await processSound<Hit>(pcm, query);
				if (hit.decision === "candidate") hits.push({ file, hit, duration });
				else
					throw Error(
						hit.decision === "ambiguous"
							? "Repeated or inconsistent sound. Try a longer selection."
							: "No matching sound. Try a different clip.",
					);
			} catch (e) {
				const line = document.createElement("p");
				line.textContent = `Video ${i + 1} · ${e}`;
				$("#list").append(line);
			}
		}
		input.disabled = false;
		note();
		$("#progress").replaceChildren();
		const best = hits.sort((a, b) => b.hit.score - a.hit.score)[0];
		if (best) {
			const start = best.hit.offsetUs / 1e6,
				shift = Math.max(0, -start);
			done(
				{
					file: best.file,
					start: Math.max(0, start),
					length: Math.min(length - shift, best.duration - Math.max(0, start)),
				},
				shift,
			);
		}
	});
}
function player(a: Clip, b: Clip, sample = false) {
	const label = sample ? "Stage" : "Angle 2";
	show(
		`<section><figure><video playsinline></video><video playsinline muted></video></figure><input class=track aria-label="Moment time" type=range min=0 step=.01 max="${a.length}"><div class=row><output></output><button id=play>Play</button><button id=sound>Sound 1</button></div></section><aside><em>${sample ? "Sample event" : "Local review"}　/　Matched audio</em><h1>Same beat.<br>Another view.</h1><p>Drag across the picture or choose a camera. Check the event and the view yourself.</p><div class=row><button id=one>Original</button><button id=two>${label}</button></div><a href="/">Start over</a></aside>`,
	);
	const [v, w] = document.querySelectorAll("video");
	const range = $<HTMLInputElement>("input");
	v.src = url(a.file);
	w.src = url(b.file);
	function seek(t: number) {
		v.currentTime = a.start + t;
		w.currentTime = b.start + t;
		range.value = String(t);
		$("output").textContent = time(t);
	}
	seek(sample ? 4 : 0);
	function reveal(n: number) {
		w.style.clipPath = `inset(0 ${100 - n}% 0 0)`;
		$("#one").setAttribute("aria-pressed", String(n === 0));
		$("#two").setAttribute("aria-pressed", String(n === 100));
	}
	reveal(0);
	click("#one", () => reveal(0));
	click("#two", () => reveal(100));
	const f = $("figure");
	f.onpointerdown = (e) => f.setPointerCapture(e.pointerId);
	f.onpointermove = (e) => {
		if (f.hasPointerCapture(e.pointerId))
			reveal(
				Math.min(
					100,
					Math.max(
						0,
						(100 * (e.clientX - f.getBoundingClientRect().left)) /
							f.clientWidth,
					),
				),
			);
	};
	range.oninput = () => seek(+range.value);
	function pause() {
		v.pause();
		w.pause();
		$("#play").textContent = "Play";
	}
	click("#play", async () => {
		if (!v.paused) return pause();
		try {
			await Promise.all([v.play(), w.play()]);
			$("#play").textContent = "Pause";
		} catch {
			pause();
			note("Playback unavailable. Try Chrome with H.264/AAC.");
		}
	});
	click("#sound", () => {
		v.muted = !v.muted;
		w.muted = !v.muted;
		$("#sound").textContent = v.muted ? "Sound 2" : "Sound 1";
	});
	function tick() {
		if (!v.isConnected) return;
		if (!v.paused) {
			const t = v.currentTime - a.start;
			if (t >= a.length - 0.02) {
				pause();
				seek(0);
			} else if (v.readyState < 2 || w.readyState < 2) {
				pause();
				note("Buffering. Press Play to resume.");
			} else {
				if (Math.abs(w.currentTime - b.start - t) > 0.055 && !w.seeking)
					w.currentTime = b.start + t;
				range.value = String(t);
				$("output").textContent = time(t);
			}
		}
		requestAnimationFrame(tick);
	}
	tick();
}
home();
