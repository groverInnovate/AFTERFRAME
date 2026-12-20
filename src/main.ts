import { canScan, showInvite } from "./invitation";
import {
	concert,
	credit,
	sampleFile,
	sampleFocus,
	sampleLength,
	sampleName,
	sampleQuery,
	sampleStart,
} from "./sample";
import { mountStory, story } from "./story";
import "./style.css";
import "./story.css";
import { analyze, type Source } from "./compose";
import { covers, type Span, timeline } from "./coverage";
import DSP from "./dsp?worker&inline";
import { CanvasSink, cut, open, read } from "./media";
import { studio } from "./studio";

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
let releaseEdit: (() => void) | undefined;
function launchStudio(
	sources: Source[],
	back: () => void,
	sample = false,
	permit = async () => true,
) {
	show("");
	releaseEdit = studio(main, sources, back, permit, sample);
}
let releaseStory: (() => void) | undefined;
function show(html: string) {
	main.onkeydown = null;
	releaseStory?.();
	releaseStory = undefined;
	releaseEdit?.();
	releaseEdit = undefined;
	for (const v of document.querySelectorAll("video")) v.pause();
	for (const u of urls.splice(0)) URL.revokeObjectURL(u);
	main.innerHTML = html;
	if (main.querySelector(".intro") === null) main.focus();
	window.scrollTo(0, 0);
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
function processSound<T>(
	pcm: Float32Array,
	query?: Float32Array,
	signal?: AbortSignal,
) {
	signal?.throwIfAborted();
	return new Promise<T>((resolve, reject) => {
		const abort = () => {
			worker.terminate();
			worker = new DSP();
			reject(signal?.reason);
		};
		signal?.addEventListener("abort", abort, { once: true });
		worker.onmessage = (e) => {
			signal?.removeEventListener("abort", abort);
			if (e.data.error) reject(Error(e.data.error));
			else resolve(e.data);
		};
		worker.onerror = () => {
			signal?.removeEventListener("abort", abort);
			reject(Error("Sound check interrupted. Try again."));
		};
		worker.postMessage({ pcm, query }, [pcm.buffer]);
	});
}
type Clip = { file: Blob; start: number; length: number };
type Hit = { offsetUs: number; score: number; decision: string };
const time = (n: number) => `${n.toFixed(2)} s`;
async function sampleMatch(recover: boolean) {
	const stage = (n: number, text: string) => {
		const foot = $("footer");
		foot.textContent = text;
		const bar = document.createElement("progress");
		bar.max = concert ? 4 : 3;
		bar.value = n;
		bar.setAttribute("aria-label", text);
		foot.append(bar);
	};
	stage(0, "Loading the two clips…");
	const [file, other] = await Promise.all(
		["house", "stage"].map(async (n) => (await fetch(sampleFile(n))).blob()),
	);
	stage(1, "Reading the original soundtrack…");
	const query = await processSound<Float32Array>(
		sampleQuery((await read(file)).pcm),
	);
	stage(2, "Matching the two recordings by sound…");
	const hit = await processSound<Hit>((await read(other)).pcm, query);
	if (hit.decision !== "candidate") throw Error("Sample could not align.");
	const original = { file, start: sampleStart, length: sampleLength },
		alternate = {
			file: other,
			start: hit.offsetUs / 1e6,
			length: sampleLength,
		};
	const sources = [
		{ ...original, name: "Original", shift: 0 },
		{ ...alternate, name: "Stage", shift: 0 },
	];
	let edit: { from: number; to: number }[] | undefined;
	if (concert) {
		stage(3, "Verifying timing and choosing the clearest view…");
		const { shots, step } = await analyze(
			sources,
			new AbortController().signal,
		);
		edit = shots
			.filter((x) => x.camera === 1)
			.map((x) => ({ from: x.from * step, to: x.to * step }));
		if (!edit.length) throw Error("No second view was selected.");
	}
	const compare = () =>
		player(
			original,
			alternate,
			true,
			undefined,
			0,
			undefined,
			recover ? sampleFocus - sampleStart : 0,
			2,
			undefined,
			edit,
		);
	if (recover) launchStudio(sources, compare, true);
	else compare();
}
function problem(title: string, help: string, control: string) {
	note();
	const foot = $("footer");
	foot.innerHTML =
		"<strong></strong><p></p><div class=row><button class=primary></button><button>Dismiss</button></div>";
	$("footer strong").textContent = title;
	$("footer p").textContent = help;
	const [retry, dismiss] = foot.querySelectorAll("button");
	retry.textContent = control === "#host" ? "Choose another" : "Try again";
	retry.onclick = () => {
		note();
		$(control).click();
	};
	dismiss.onclick = () => {
		note();
		$(control === "#host" ? "#start" : control).focus();
	};
	retry.focus();
}
function home() {
	show(story);
	releaseStory = mountStory(main, note);
	const busy = (value: boolean) => {
		for (const id of [
			"host",
			"demo",
			"recoverSample",
			"tech",
			"inspect",
			"start",
			"begin",
			"sync",
			"switchViews",
			"device",
		]) {
			const control = field(id);
			control.disabled = value;
			control.setAttribute("aria-busy", String(value));
		}
	};
	click("#recoverSample", async () => {
		busy(true);
		try {
			await sampleMatch(true);
		} catch {
			problem(
				"We couldn’t build this preview.",
				"Retry the sample or choose your own recordings in Studio.",
				"#recoverSample",
			);
		} finally {
			if (document.querySelector("#host")) busy(false);
		}
	});
	picker("host", "Find my moment", async ([file]) => {
		busy(true);
		try {
			note("Reading sound locally…");
			const data = await read(file);
			edit(file, data);
		} catch (e) {
			problem(
				"We couldn’t read that recording.",
				(e instanceof Error ? e.message + " " : "") +
					"Choose a local file with clear sound, between 3 seconds and 5 minutes long.",
				"#host",
			);
		} finally {
			if (document.querySelector("#host")) busy(false);
		}
	});
	click("#device", async () => {
		const btn = field("device");
		btn.disabled = true;
		note("Checking sample playback and export locally…");
		const start = performance.now();
		try {
			const video = await (await fetch(sampleFile("house"))).blob();
			if (!btn.isConnected) return;
			const clip = await cut(video, 1, 4.5);
			const decoded = await read(clip);
			const input = open(clip);
			try {
				const track = await input.getPrimaryVideoTrack();
				if (
					!track ||
					!(await new CanvasSink(track).getCanvas(1)) ||
					decoded.duration < 3.45 ||
					decoded.duration > 3.57
				)
					throw Error("Preview verification failed.");
				if (btn.isConnected)
					note(
						`H.264 and AAC ready for this sample. Checked 3.5 seconds in ${((performance.now() - start) / 1000).toFixed(1)} s. No upload.`,
					);
			} finally {
				input.dispose();
			}
		} catch (e) {
			if (btn.isConnected)
				note(
					`Device check incomplete. ${e instanceof Error ? e.message : "Try another browser."}`,
				);
		} finally {
			btn.disabled = false;
		}
	});
	click("#demo", async () => {
		busy(true);
		try {
			await sampleMatch(false);
		} catch {
			problem(
				"The demo couldn’t load.",
				"Check your connection and retry, or try a browser that supports H.264 and AAC.",
				"#demo",
			);
		} finally {
			if (document.querySelector("#host")) busy(false);
		}
	});
}
function edit(
	file: Blob,
	{ duration, pcm }: { duration: number; pcm: Float32Array },
) {
	show(`<section><video playsinline controls></video><div class=zoomStrip><div class=filmstrip><div class=frames><canvas aria-hidden=true width=720 height=128></canvas></div>
<input aria-label="In" type=range id=left min=0 step=.01>
<input aria-label="Out" type=range id=right min=3 step=.01></div></div>
<div class=deck><label for=left>In <output id=a></output></label><strong id=length></strong><label for=right>Out <output id=b></output></label></div><div class="row trimTools"><button id=repeat aria-pressed=false>Loop selection</button><button id=zoom>Zoom · 1×</button></div></section>
<aside><em>01　/　Original</em><h1>Mark the moment</h1><p>Drag the handles around 3–15 seconds of distinctive sound. Your recording stays here.</p><button id=invite class=primary>What will be shared?</button><button id=local>Check on this device</button></aside>`);
	const video = $<HTMLVideoElement>("video");
	video.src = url(file);
	const l = $<HTMLInputElement>("#left"),
		r = $<HTMLInputElement>("#right");
	l.max = String(duration);
	r.min = "0";
	r.max = String(duration);
	l.value = String(Math.max(0, (duration - 8) / 2));
	r.value = String(Math.min(duration, +l.value + 8));
	function update(left: boolean) {
		l.value = String(Math.min(+l.value, duration - 3));
		r.value = String(Math.max(+r.value, 3));
		if (left)
			r.value = String(
				Math.max(+l.value + 3, Math.min(+l.value + 15, +r.value)),
			);
		else
			l.value = String(
				Math.max(+r.value - 15, Math.min(+r.value - 3, +l.value)),
			);
		const strip = $(".filmstrip .frames");
		strip.style.setProperty("--in", `${(100 * +l.value) / duration}%`);
		strip.style.setProperty("--out", `${100 - (100 * +r.value) / duration}%`);
		l.setAttribute("aria-valuetext", time(+l.value));
		r.setAttribute("aria-valuetext", time(+r.value));
		$("#length").textContent = time(+r.value - +l.value);
		$("#a").textContent = time(+l.value);
		$("#b").textContent = time(+r.value);
		video.currentTime = left ? +l.value : +r.value;
	}
	let zoom = 1,
		repeat = false;
	const scroller = $(".zoomStrip");
	click("#zoom", () => {
		zoom = zoom === 8 ? 1 : zoom * 2;
		$(".filmstrip").style.width = zoom * 100 + "%";
		$("#zoom").textContent = "Zoom · " + zoom + "×";
		scroller.scrollLeft =
			(scroller.scrollWidth * (+l.value + +r.value)) / (2 * duration) -
			scroller.clientWidth / 2;
	});
	click("#repeat", async () => {
		if (repeat) {
			repeat = false;
			$("#repeat").setAttribute("aria-pressed", "false");
			video.pause();
			return;
		}
		repeat = true;
		$("#repeat").setAttribute("aria-pressed", "true");
		video.currentTime = +l.value;
		try {
			await video.play();
		} catch {
			repeat = false;
			$("#repeat").setAttribute("aria-pressed", "false");
			note("Playback unavailable. You can still mark the selection.");
		}
	});
	video.ontimeupdate = () => {
		if (
			repeat &&
			(video.currentTime >= +r.value - 0.03 ||
				video.currentTime < +l.value - 0.03)
		)
			video.currentTime = +l.value;
	};
	video.onpause = () => {
		if (!video.isConnected) return;
		if (repeat && video.ended) {
			video.currentTime = +l.value;
			void video.play().catch(note);
			return;
		}
		repeat = false;
		$("#repeat").setAttribute("aria-pressed", "false");
	};
	l.oninput = () => update(true);
	r.oninput = () => update(false);
	update(true);
	const canvas = $<HTMLCanvasElement>("canvas"),
		ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#ff8767";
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
	click("#invite", async () => {
		const start = +l.value,
			length = +r.value - start;
		const q = await processSound<Float32Array>(
			pcm.slice(Math.round(start * 8000), Math.round(+r.value * 8000)),
		);
		createRoom({ file, start, length }, q);
	});
	click("#local", async () => {
		const start = +l.value,
			length = +r.value - start;
		const query = await processSound<Float32Array>(
			pcm.slice(Math.round(start * 8000), Math.round(+r.value * 8000)),
		);
		scan(query, length, (_clip, _shift, _next, matches) => {
			const view = (index: number, t = matches[index].shift) => {
				const chosen = matches[index];
				player(
					{ file, start, length },
					chosen,
					false,
					matches,
					index,
					(i, at) => view(i, at),
					t,
					index + 2,
					matches,
				);
			};
			view(0);
		});
	});
}
function scan(
	query: Float32Array,
	length: number,
	done: (
		guest: Clip,
		shift: number,
		next: (() => void) | undefined,
		matches: (Clip & Span)[],
	) => void,
) {
	show(
		`<aside><em>Local search　/　${time(length)}</em><h1>Find another view</h1><p>Your videos stay here until you approve a clip.</p><label class="pick primary">Check my videos<input id=guest type=file multiple accept="video/*"></label><p>Up to 10 videos, 5 min each, 15 min total. Cloud items may download first.</p><div id=progress></div><div id=list aria-live=polite></div></aside>`,
	);
	picker("guest", "Check my videos", async (files) => {
		if (files.length > 10) throw Error("Choose at most 10 files.");
		const input = $<HTMLInputElement>("#guest");
		input.disabled = true;
		const controller = new AbortController();
		let total = 0,
			paused = false,
			cancel = false;
		const hits: { file: File; hit: Hit; duration: number }[] = [];
		$("#progress").innerHTML =
			"<progress id=batch aria-label='Videos checked'></progress><p id=scanCount></p><div class=row><button id=pause>Pause</button><button id=cancel>Cancel</button></div>";
		click("#pause", () => {
			paused = !paused;
			$("#pause").textContent = paused ? "Resume" : "Pause";
		});
		click("#cancel", () => {
			cancel = true;
			controller.abort();
			input.disabled = false;
			$("#progress").replaceChildren();
			note("Search canceled. Select files to start again.");
		});
		$("#list").replaceChildren();
		for (const [i, file] of files.entries()) {
			while (paused && !cancel && input.isConnected)
				await new Promise((r) => setTimeout(r, 100));
			if (cancel || !input.isConnected) return;
			$<HTMLProgressElement>("#batch").max = files.length;
			$<HTMLProgressElement>("#batch").value = i;
			note(`Checking ${i + 1} of ${files.length}`);
			$("#scanCount").textContent =
				`Video ${i + 1} of ${files.length} · ${hits.length} possible matches`;
			try {
				const { pcm, duration } = await read(
					file,
					controller.signal,
					Math.min(300, 900 - total),
				);
				if (cancel || !input.isConnected) return;
				total += duration;
				if (total > 900) throw Error("Batch exceeds 15 minutes.");
				const hit = await processSound<Hit>(pcm, query, controller.signal);
				if (hit.decision === "candidate") hits.push({ file, hit, duration });
				else
					throw Error(
						hit.decision === "ambiguous"
							? "Repeated or inconsistent sound. Try a longer selection."
							: "No matching sound. Try a different clip.",
					);
			} catch (e) {
				if (cancel || !input.isConnected) return;
				const line = document.createElement("p");
				line.textContent = `Video ${i + 1} · ${e}`;
				$("#list").append(line);
			}
		}
		input.disabled = false;
		note();
		$("#progress").replaceChildren();
		if (cancel || !input.isConnected) return;
		hits.sort((a, b) => b.hit.score - a.hit.score);
		const matches = hits.map(({ file, hit, duration }) => {
			const offset = hit.offsetUs / 1e6,
				shift = Math.max(0, -offset),
				start = Math.max(0, offset);
			return {
				file,
				start,
				shift,
				length: Math.min(length - shift, duration - start),
			};
		});
		function offer(i: number) {
			const best = matches[i];
			if (best)
				done(
					best,
					best.shift,
					matches.length > 1
						? () => offer((i + 1) % matches.length)
						: undefined,
					matches,
				);
		}
		offer(0);
	});
}
function player(
	a: Clip,
	b: Clip,
	sample = false,
	spans: Span[] = [{ shift: 0, length: b.length }],
	index = 0,
	select?: (i: number, t: number) => void,
	initial = sample ? 4 : spans[index].shift,
	camera = index + 2,
	local?: (Clip & Span)[],
	edit?: { from: number; to: number }[],
) {
	const span = spans[index];
	const relative = (t: number) =>
		b.start + Math.max(0, Math.min(b.length, t - span.shift));
	const label = sample ? "Stage" : `Angle ${camera}`;
	show(
		`<section class="review" tabindex="-1">
<div class=deck><em>${sample ? sampleName : "Synchronized views"}</em><button id=dim aria-pressed=false>Dim lights</button></div>
<figure><video playsinline></video><video playsinline muted></video><strong id=scene role=status>Original</strong></figure>
<input class=track aria-label="Moment time" type=range min=0 step=.01 max="${a.length}">
<div class="row console"><button id=play aria-keyshortcuts="Space">Play</button><output aria-live=off></output><button id=sound>Audio · Original</button></div>
<div class="row angles"><button id=one aria-keyshortcuts="1"><canvas aria-hidden=true width=144 height=82></canvas>Original</button><button id=two aria-keyshortcuts="2"><canvas aria-hidden=true width=144 height=82></canvas>${label}</button></div>
<div class=take></div></section>
<aside class=reviewInfo><em>${sample ? (concert ? "Six seconds" : "Eight seconds") : "Local review"}　/　Matched audio</em><h1>${sample ? (concert ? "One song. <br>Two phones." : "One dance. <br>Two views.") : "Same beat. <br>Another view."}</h1><p id=angleHelp>${sample ? (concert ? "The first fan loses the singer. AFTERFRAME switches to another fan’s view while the first phone’s audio keeps playing." : "Watch the picture change while the music keeps playing. Switch views or drag across the film to compare.") : "Drag across the picture or choose a camera. Check the event and the view yourself."}</p>
${sample && concert ? "<button id=missed>See the missed frame</button>" : ""}
${sample ? "<button id=again>Replay the recovery</button>" : ""}
<a id=restart href="/">${sample ? "Find my own moment" : "Start over"}</a>
<p class=keys>Space to play or pause · 1 and 2 to switch views</p>${sample ? credit : ""}</aside>`,
	);
	const [v, w] = document.querySelectorAll("video");
	const range = $<HTMLInputElement>("input");
	if (sample || local) {
		const action = document.createElement("button");
		action.className = "primary";
		action.id = "recover";
		action.textContent = "Recover this moment";
		const before = $(".take");
		if (!sample) {
			const consent = document.createElement("label");
			consent.innerHTML =
				'<input type=checkbox id="ownEdit"> I can edit all selected recordings and their sound.';
			before.append(consent);
			action.disabled = true;
			field("ownEdit").onchange = () => {
				action.disabled = !field("ownEdit").checked;
			};
		}
		before.append(action);
		click("#recover", () => {
			if (!sample && !field("ownEdit").checked) return;
			const at = Number(range.value);
			const sources = [
				{ ...a, shift: 0, name: "Original" },
				...(local ?? [{ ...b, shift: 0 }]).map((s, i) => ({
					...s,
					name: sample ? "Stage" : `Angle ${i + 2}`,
				})),
			];
			launchStudio(
				sources,
				() =>
					player(a, b, sample, spans, index, select, at, camera, local, edit),
				sample,
			);
		});
	}
	v.preload = w.preload = "auto";
	const cursor = timeline(
		$("section"),
		a.length,
		spans,
		index,
		select
			? (i) => {
					const t = Number(range.value);
					if (i !== index) {
						select(i, covers(spans[i], t) ? t : spans[i].shift);
						document
							.querySelector<HTMLButtonElement>(
								".coverageChoice[aria-pressed=true]",
							)
							?.focus();
					} else seek(span.shift);
				}
			: undefined,
		sample,
		camera - index,
	);
	let guided = sample && initial === 0;
	let active = false;
	const scene = $("#scene");
	const cards = document.querySelectorAll<HTMLCanvasElement>(".angles canvas");
	let last = -1;
	function preview(t: number) {
		if (!active) cards[1].getContext("2d")?.clearRect(0, 0, 144, 82);
		if (Math.abs(last - t) < 0.09) return;
		last = t;
		[v, w].forEach((video, i) => {
			if (video.readyState >= 2 && !video.seeking && (!i || active))
				cards[i].getContext("2d")?.drawImage(video, 0, 0, 144, 82);
		});
	}
	const still = () => {
		if (v.isConnected) {
			last = -1;
			preview(+range.value);
		}
	};
	v.onseeked = v.onloadeddata = still;
	v.onerror = () => {
		if (!v.isConnected) return;
		pause();
		scene.textContent = "Original unavailable";
		$("#angleHelp").textContent =
			"This browser couldn’t play the original. Try a locally saved H.264 video with AAC sound.";
		field("play").disabled = true;
		const again = document.getElementById("again");
		if (again) again.hidden = true;
	};
	click("#dim", () =>
		$("#dim").setAttribute(
			"aria-pressed",
			String($(".review").classList.toggle("dim")),
		),
	);
	main.onkeydown = (e) => {
		if (
			!v.isConnected ||
			e.altKey ||
			e.ctrlKey ||
			e.metaKey ||
			e.repeat ||
			(e.target as HTMLElement).matches("input,select,textarea") ||
			(e.key === " " && (e.target as HTMLElement).matches("button,a"))
		)
			return;
		const id = (
			{ " ": "play", "1": "one", "2": "two" } as Record<string, string>
		)[e.key];
		if (id) {
			e.preventDefault();
			$("#" + id).click();
		}
	};
	function availability(t: number) {
		const next = covers(span, t) && !w.error;
		if (active !== next) {
			active = next;
			if (!active) {
				w.pause();
				v.muted = false;
				w.muted = true;
				$("#sound").textContent = "Audio · Original";
				reveal(0);
			} else {
				w.currentTime = relative(t);
				if (!v.paused)
					void w.play().catch(() => {
						if (w.isConnected && active) {
							pause();
							note("Press Play to resume both views.");
						}
					});
			}
		}
		const disabled = !active || w.readyState < 2 || w.seeking || w.ended;
		field("two").disabled = field("sound").disabled = disabled;
	}
	function renderTime(t: number) {
		cursor(t);
		preview(t);
		if (guided && !w.error) {
			const clear = edit ? edit.some((x) => t >= x.from && t < x.to) : t >= 3.4;
			if (edit && !clear && $("#one").getAttribute("aria-pressed") !== "true")
				reveal(0);
			if (
				clear &&
				!field("two").disabled &&
				$("#two").getAttribute("aria-pressed") !== "true"
			)
				reveal(100);
			const line =
				clear && $("#two").getAttribute("aria-pressed") === "true"
					? "Recovered · Original audio"
					: edit
						? "Original · Live"
						: t >= 2.45
							? "View blocked · Audio continues"
							: "Original · Garba";
			if (scene.textContent !== line) scene.textContent = line;
		}
		range.value = String(t);
		range.setAttribute("aria-valuetext", time(t));
		$("output").textContent = time(t);
	}
	v.src = `${url(a.file)}#t=${a.start + initial}`;
	w.src = `${url(b.file)}#t=${relative(initial)}`;
	v.onloadedmetadata = () => {
		v.currentTime = a.start + Number(range.value);
	};
	w.onloadedmetadata = () => {
		w.currentTime = relative(Number(range.value));
	};
	function seek(t: number) {
		v.currentTime = a.start + t;
		if (!w.error) w.currentTime = relative(t);
		availability(t);
		renderTime(t);
	}
	seek(initial);
	function reveal(n: number) {
		if (n > 0 && !active) {
			note("Only the original covers this time.");
			return;
		}
		if (n > 0 && (w.error || w.readyState < 2 || w.seeking)) {
			note("Waiting for the second view. Try again when ready.");
			return;
		}
		note();
		if (!guided)
			scene.textContent = n === 0 ? "Original" : n === 100 ? label : "Compare";
		$("figure").style.setProperty("--wipe", `${n}%`);
		$("figure").classList.toggle("comparing", n > 0 && n < 100);
		w.style.clipPath = `inset(0 ${100 - n}% 0 0)`;
		$("#one").setAttribute("aria-pressed", String(n === 0));
		$("#two").setAttribute("aria-pressed", String(n === 100));
	}
	reveal(0);
	field("two").disabled = true;
	w.onseeked = w.onloadeddata = () => {
		if (w.isConnected) {
			availability(+range.value);
			still();
		}
	};
	w.onerror = () => {
		if (!w.isConnected) return;
		active = false;
		guided = false;
		pause();
		w.muted = true;
		v.muted = false;
		reveal(0);
		field("two").disabled = field("sound").disabled = true;
		$("#sound").textContent = "Audio · Original";
		f.onpointerdown = f.onpointermove = null;
		$("aside h1").textContent = "Original view";
		$("#angleHelp").textContent =
			"Second view unavailable. You can still play the original recording.";
	};

	click("#one", () => {
		guided = false;
		reveal(0);
	});
	click("#two", () => {
		guided = false;
		reveal(100);
	});
	const f = $("figure");
	f.onpointerdown = (e) => {
		guided = false;
		f.setPointerCapture(e.pointerId);
	};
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
	range.oninput = () => {
		if (v.paused) $("#play").textContent = "Play";
		guided = false;
		seek(+range.value);
		reveal(
			$("#two").getAttribute("aria-pressed") === "true" && active ? 100 : 0,
		);
	};
	function pause() {
		v.pause();
		w.pause();
		$("#play").textContent = "Play";
	}
	click("#play", async () => {
		if (!v.paused) return pause();
		if ($("#play").textContent === "Replay") return replay();
		const originalOnly = !active || Boolean(w.error);
		note();
		try {
			if (originalOnly) await v.play();
			else await Promise.all([v.play(), w.play()]);
			if (v.paused || !v.isConnected) return;
			$("#play").textContent = "Pause";
		} catch {
			if (!v.isConnected || (!originalOnly && w.error)) return;
			pause();
			note("Playback unavailable. Try Chrome with H.264/AAC.");
		}
	});
	click("#sound", () => {
		guided = false;
		scene.textContent =
			$("#two").getAttribute("aria-pressed") === "true" ? label : "Original";
		v.muted = !v.muted;
		w.muted = !v.muted;
		$("#sound").textContent = v.muted ? `Audio · ${label}` : "Audio · Original";
	});
	function replay() {
		pause();
		guided = !w.error;
		if (sample && concert)
			$("#angleHelp").textContent =
				"Watch the second phone take over. Listen for the continuous sound from the first phone.";
		v.muted = false;
		w.muted = true;
		$("#sound").textContent = "Audio · Original";
		reveal(0);
		seek(0);
		if (w.error) $("#play").click();
		else ready();
	}
	if (sample) click("#again", replay);
	if (sample && concert)
		click("#missed", () => {
			pause();
			guided = false;
			reveal(0);
			seek(sampleFocus - sampleStart);
			scene.textContent = "Original · Singer out of frame";
			$("#angleHelp").textContent =
				"Choose Stage to see the very same instant from the second phone. Switch back to Original to compare.";
			if (!w.error) $("#two").focus();
		});
	function finish() {
		pause();
		if (guided) {
			guided = false;
			scene.textContent =
				$("#two").getAttribute("aria-pressed") === "true"
					? "Moment recovered"
					: "Original";
			$("#play").textContent = "Replay";
			return;
		}
		seek(0);
	}
	function ready() {
		if (!v.isConnected || !guided || w.error) return;
		if (v.readyState >= 2 && w.readyState >= 2 && !w.seeking && !v.seeking) {
			$("#play").click();
			return;
		}
		if (!v.error) requestAnimationFrame(ready);
	}
	if (guided) ready();
	function tick() {
		if (!v.isConnected) return;
		if (v.ended && $("#play").textContent !== "Replay") finish();
		if (!v.paused && !v.seeking) {
			const t = Math.max(0, v.currentTime - a.start);
			availability(t);
			if (t >= a.length - 0.02) {
				finish();
			} else if (
				v.readyState < 2 ||
				(active &&
					!w.seeking &&
					w.readyState < 2 &&
					$("#one").getAttribute("aria-pressed") !== "true")
			) {
				pause();
				note("Buffering. Press Play to resume.");
			} else {
				if (
					active &&
					!w.ended &&
					Math.abs(w.currentTime - relative(t)) > 0.055 &&
					!w.seeking &&
					!v.seeking
				) {
					if (v.muted)
						v.currentTime = a.start + span.shift + w.currentTime - b.start;
					else w.currentTime = relative(t);
				}
				renderTime(t);
			}
		}
		requestAnimationFrame(tick);
	}
	tick();
}
const micro = (s: number) => Math.round(s * 1e6);
const hex = (bytes: Uint8Array) =>
	Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
// Bound memory while verifying a reselected recording. This tree digest stays local.
async function identify(blob: Blob) {
	const hashes: string[] = [];
	const chunk = 4 * 1024 * 1024;
	for (let i = 0; i < blob.size; i += chunk)
		hashes.push(await digest(blob.slice(i, i + chunk)));
	return digest(new Blob(hashes));
}
async function digest(blob: Blob) {
	return hex(
		new Uint8Array(
			await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
		),
	);
}
const cloud = import.meta.env.VITE_AF_CLOUD === "1";
function transferURL(value: string) {
	const u = new URL(value);
	if (
		u.protocol !== "https:" ||
		!u.hostname.endsWith(".s3.ap-south-1.amazonaws.com") ||
		u.username ||
		u.password ||
		u.port
	)
		throw Error("Unrecognized media store.");
	return u;
}
async function api<T = unknown>(
	path: string,
	key: string,
	body: unknown = {},
	binary = false,
): Promise<T> {
	if (cloud && body instanceof Blob) {
		const grant = await api<{ url: string; checksum: string; ready?: boolean }>(
			path.replace(/\/stage$/, "/upload"),
			key,
		);
		if (!grant.ready) {
			const uploaded = await fetch(transferURL(grant.url), {
				method: "PUT",
				body,
				credentials: "omit",
				redirect: "error",
				headers: {
					"Content-Type": "video/mp4",
					"If-None-Match": "*",
					"x-amz-checksum-sha256": grant.checksum,
				},
			});
			if (!uploaded.ok && uploaded.status !== 412)
				throw Error("Upload interrupted. Retry the approved clip.");
		}
		return {} as T;
	}
	const res = await fetch(`/v1/${path}`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			authorization: `Bearer ${key}`,
			"x-afterframe": "1",
		},
		body:
			body instanceof Blob ? await body.arrayBuffer() : JSON.stringify(body),
		cache: "no-store",
	});
	if (res.status === 403)
		throw Error("Link expired or unavailable. Ask for a fresh invitation.");
	if (!res.ok && !(path.endsWith("/stage") && res.status === 409))
		throw Error("Transfer rejected. Check the clip or request a new link.");
	if (binary && cloud) {
		const { url } = await res.json();
		const download = await fetch(transferURL(url), {
			cache: "no-store",
			credentials: "omit",
			redirect: "error",
		});
		if (!download.ok) throw Error("Playback expired. Reopen this angle.");
		return download.blob() as Promise<T>;
	}
	return binary ? (res.blob() as Promise<T>) : res.json();
}
type Room = {
	owner: string;
	invite: string;
	id: string;
	expires: number;
	start: number;
	length: number;
	fingerprint: string;
	descriptorBytes?: number;
};
type Result = {
	edit?: boolean;
	id: string;
	save: boolean;
	shift: number;
	length: number;
	sha: string;
};
type Query = {
	edit?: boolean;
	name: string;
	alias: string;
	descriptor: string;
	expires: number;
	length: number;
	save: boolean;
};
const date = (ms: number) => new Date(ms).toLocaleString();
const field = (id: string) => $<HTMLInputElement>(`#${id}`);
function createRoom(clip: Clip, q: Float32Array) {
	show(`<aside><em>Private request · ${cloud ? "AWS development test" : "Local lab"}</em><h1>What will be shared?</h1><p>Your name, event, ${time(clip.length)} duration and a sound fingerprint. It may reveal recognizable audio. Your recording stays here. Anyone with the link can see the request.</p>
<label>Your display name<input id=name maxlength=60></label><label>Event alias<input id=alias maxlength=60></label><label>Expires in hours<input id=hours type=number min=1 max=24 value=24></label>
<label><input id=allow type=checkbox> Ask to save approved clips</label><label><input id=askEdit type=checkbox> Also ask to edit video and sound into a private MP4</label><button id=create class=primary>Create private link</button><a href="/">Cancel</a></aside>`);
	field("askEdit").onchange = () => {
		if (field("askEdit").checked) field("allow").checked = true;
	};
	field("allow").onchange = () => {
		if (!field("allow").checked) field("askEdit").checked = false;
	};
	const owner = secret(),
		invite = secret();
	click("#create", async () => {
		const name = field("name").value.trim(),
			alias = field("alias").value.trim(),
			hours = +field("hours").value;
		if (!name || !alias || !Number.isInteger(hours) || hours < 1 || hours > 24)
			throw Error("Enter both names and 1–24 hours.");
		const descriptor = btoa(
			Array.from(q, (v) =>
				String.fromCharCode(
					Math.max(0, Math.min(255, Math.round(24 * v) + 128)),
				),
			).join(""),
		);
		const fingerprint = await identify(clip.file);
		const { id, expires } = await api<{ id: string; expires: number }>(
			"new",
			owner,
			{
				owner,
				invite,
				alias,
				name,
				version: 1,
				length: micro(clip.length),
				hours,
				descriptor,
				save: field("allow").checked,
				edit: field("askEdit").checked,
			},
		);
		const room = {
			id,
			expires,
			owner,
			invite,
			start: clip.start,
			length: clip.length,
			fingerprint,
			descriptorBytes: descriptor.length,
		};
		sessionStorage.setItem("owner", JSON.stringify(room));
		waiting(room, clip.file);
	});
}
function waiting(room: Room, file?: Blob) {
	const { id, owner, invite, start, expires } = room;
	const remote = canScan(location.origin);
	show(
		`<aside class=waiting><em>Private request · ${remote ? "Invite a guest" : "This computer only"}</em><h1>Waiting for angles</h1>
<div id=invitation><p>${remote ? "Anyone who scans can see your request. Only show this code to people you trust." : "This link only works here. Open the guest view in another tab to test both sides."}</p>
<input readonly aria-label="Invitation" id=link><div class=row><button id=copy class=primary>Copy link</button>${remote ? "<button id=share>Share</button>" : "<a id=secondTab target=_blank rel=noopener>Open guest view ↗</a>"}</div></div>
<p>Keep this tab for owner access. Expires ${date(expires)}.</p>
<div class=trace><em>${cloud ? "AWS · Mumbai" : "Local server"} / Activity</em>
<div>Original recording<b>0 B sent</b></div>
<div>Sound fingerprint<b id=fingerprintSize></b></div>
<div>Display name, event and duration<b>Shared</b></div>
<div>Approved excerpts<b id=approved>Checking…</b></div>
<div>${cloud ? "API Gateway" : "Local service"} · Last check<b id=latency>Connecting…</b></div></div><div id=results aria-live=polite></div><div class=row><button id=close>Close uploads</button><button id=delete>Delete request</button></div><a href="/" target="_blank" rel="noopener">Sample in new tab</a></aside>`,
	);
	const link = `${location.origin}/#guest/${id}/${invite}`;
	field("link").value = link;
	const invitation = $("#invitation");
	const approved = $("#approved"),
		latency = $("#latency");
	$("#fingerprintSize").textContent = room.descriptorBytes
		? room.descriptorBytes.toLocaleString() + " B encoded"
		: "Shared";
	if (remote) {
		const code = document.createElement("details");
		code.innerHTML = "<summary>Show private QR code</summary>";
		invitation.prepend(code);
		code.ontoggle = () => {
			if (code.open && !code.querySelector("canvas")) showInvite(code, link);
		};
	} else $<HTMLAnchorElement>("#secondTab").href = link;
	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			note("Invitation copied.");
		} catch {
			field("link").select();
			note("Copy the selected link.");
		}
	}
	click("#copy", copy);
	if (remote)
		click("#share", async () => {
			try {
				await navigator.share({
					text: "Did you film this part? Check your clips privately. You choose what to send.",
					url: link,
				});
			} catch {
				await copy();
			}
		});
	const call = (op: string) => api(`${id}/${op}`, owner);
	click("#delete", async () => {
		await call("delete");
		sessionStorage.removeItem("owner");
		home();
		note("Request and approved clips deleted.");
	});
	click("#close", async () => {
		await call("close");
		invitation.hidden = true;
		note("Closed to new uploads.");
	});
	const box = $("#results");
	let editingIds: string[] = [];
	let previous = "",
		watch = "";
	async function poll() {
		if (!box.isConnected && !watch) return;
		if (Date.now() >= expires) {
			sessionStorage.removeItem("owner");
			show(
				'<aside><h1>Request expired</h1><a href="/">Return home</a></aside>',
			);
			return;
		}
		try {
			const pollStart = performance.now();
			const { clips, closed } = await api<{ clips: Result[]; closed: boolean }>(
				`${id}/results`,
				owner,
			);
			if (box.isConnected) {
				latency.textContent = Math.round(performance.now() - pollStart) + " ms";
				if (closed) invitation.hidden = true;
				approved.textContent =
					clips.length +
					" · " +
					time(clips.reduce((sum, c) => sum + c.length / 1e6, 0));
			}
			if (watch) {
				if (
					editingIds.length
						? !editingIds.every((key) =>
								clips.some((c) => c.id === key && c.edit && c.save),
							)
						: !clips.some((c) => c.id === watch)
				) {
					watch = "";
					waiting(room, file);
					note("Angle withdrawn.");
					return;
				}
			} else if (box.isConnected) {
				$("h1").textContent = clips.length
					? "Approved angles"
					: closed
						? "Uploads closed"
						: "Waiting for angles";
				const state = JSON.stringify(clips);
				if (state !== previous) {
					previous = state;
					box.replaceChildren();
					if (file && clips.length)
						timeline(
							box,
							room.length,
							clips.map((c) => ({
								shift: c.shift / 1e6,
								length: c.length / 1e6,
							})),
							-1,
						);
					const allowed = clips.filter((c) => c.edit && c.save);
					if (file && allowed.length) {
						const original = file;
						const editButton = document.createElement("button");
						editButton.id = "combine";
						editButton.className = "primary";
						editButton.textContent = `Recover with ${allowed.length} edit-approved ${allowed.length === 1 ? "angle" : "angles"}`;
						box.append(editButton);
						click("#combine", async () => {
							editButton.disabled = true;
							const permit = async () => {
								if (Date.now() >= expires) return false;
								const fresh = await api<{ clips: Result[] }>(
									`${id}/results`,
									owner,
								);
								return (
									Date.now() < expires &&
									allowed.every((item) =>
										fresh.clips.some(
											(c) =>
												c.id === item.id &&
												c.sha === item.sha &&
												c.edit &&
												c.save,
										),
									)
								);
							};
							try {
								const inputs: Source[] = [
									{
										file: original,
										start,
										length: room.length,
										shift: 0,
										name: "Original",
									},
								];
								for (const c of allowed) {
									if (!editButton.isConnected) return;
									const clip = await api<Blob>(
										`${id}/play`,
										owner,
										{ clip: c.id },
										true,
									);
									if ((await digest(clip)) !== c.sha)
										throw Error("Recording changed. Reopen the request.");
									inputs.push({
										file: clip,
										start: 0,
										shift: c.shift / 1e6,
										length: c.length / 1e6,
										name: `Angle ${clips.indexOf(c) + 2}`,
									});
								}
								if (!(await permit()) || !editButton.isConnected)
									throw Error("Edit approval no longer available.");
								editingIds = allowed.map((c) => c.id);
								watch = editingIds[0];
								launchStudio(
									inputs,
									() => {
										watch = "";
										editingIds = [];
										waiting(room, original);
									},
									false,
									permit,
								);
							} finally {
								editButton.disabled = false;
							}
						});
					}
					if (!file) {
						box.innerHTML =
							"<label class=pick>Reselect original<input id=reopen type=file></label>";
						picker("reopen", "Reselect original", async ([f]) => {
							if ((await identify(f)) !== room.fingerprint)
								throw Error("Different recording. Choose the original.");
							waiting(room, f);
						});
					} else
						for (const [i, c] of clips.entries()) {
							const button = document.createElement("button");
							button.id = i ? `view${i}` : "view";
							button.textContent = `View angle ${i + 2}`;
							box.append(button);
							const original = file;
							click(`#${button.id}`, async () => {
								const blob = await api<Blob>(
									`${id}/play`,
									owner,
									{ clip: c.id },
									true,
								);
								if ((await digest(blob)) !== c.sha || !box.isConnected)
									throw Error("Angle unavailable.");
								watch = c.id;
								const length = c.length / 1e6;
								player(
									{ file: original, start, length: room.length },
									{ file: blob, start: 0, length },
									false,
									[{ length, shift: c.shift / 1e6 }],
									0,
									undefined,
									c.shift / 1e6,
									i + 2,
								);
								$("aside").insertAdjacentHTML(
									"beforeend",
									"<button id=back>Back to request</button>",
								);
								click("#back", () => {
									watch = "";
									waiting(room, file);
								});
								if (c.save) {
									const a = document.createElement("a");
									a.href = url(blob);
									a.id = "download";
									a.download = "approved.mp4";
									a.textContent = "Save approved clip";
									$("aside").append(a);
								}
							});
						}
				}
			}
		} catch (e) {
			if (String(e).includes("expired") || Date.now() >= expires) {
				sessionStorage.removeItem("owner");
				show(
					'<aside><h1>Request expired or unavailable</h1><a href="/">Return home</a></aside>',
				);
				return;
			}
			if (editingIds.length && watch) {
				watch = "";
				editingIds = [];
				waiting(room, file);
				note("Edit closed because permission could not be verified.");
				return;
			}
			latency.textContent = "Retrying…";
			note("Connection interrupted. Retrying…");
		}
		setTimeout(poll, 1800);
	}
	void poll();
}
function receive(id: string, key: string, q: Query) {
	const data = Float32Array.from(
		atob(q.descriptor)
			.split("")
			.map((v) => (v.charCodeAt(0) - 128) / 24),
	);
	scan(data, q.length / 1e6, (clip, shift, next) => {
		show(
			`<section><video playsinline loop controls></video></section><aside><em>Possible audio match</em><h1>Is this the view?</h1><p>Check the event, picture and sound. A replay can match too.</p><label>Length <output></output><input type=range id=len min=3 step=.01 max="${clip.length}" value="${clip.length}"></label><button class=primary id=encode>Preview exact clip</button><button id=again>Try another video</button><button id=keep>Keep private</button></aside>`,
		);
		const v = $<HTMLVideoElement>("video");
		v.src = url(clip.file);
		v.currentTime = clip.start;
		const len = field("len");
		function trim() {
			$("output").textContent = time(+len.value);
			v.currentTime = clip.start;
		}
		len.oninput = trim;
		trim();
		v.ontimeupdate = () => {
			if (
				v.currentTime > clip.start + +len.value ||
				v.currentTime < clip.start - 0.1
			)
				v.currentTime = clip.start;
		};
		if (next) {
			$("#again").insertAdjacentHTML(
				"beforebegin",
				"<button id=next>Blocked? Next match</button>",
			);
			click("#next", next);
		}
		click("#again", () => receive(id, key, q));
		click("#keep", decline);
		click("#encode", async () => {
			const length = +len.value;
			if (length > clip.length + 0.000001 || clip.length < 3)
				throw Error("Too little coverage. Choose another video.");
			note("Encoding only the selected interval…");
			v.pause();
			try {
				const blob = await cut(clip.file, clip.start, clip.start + length);
				if (v.isConnected) consent(id, key, q, blob, shift, length);
			} catch (e) {
				note(
					`${e} Trim manually at ${time(clip.start)} to ${time(clip.start + length)}. Nothing uploaded.`,
				);
			}
		});
	});
	$("em").textContent = `${q.alias} · ${time(q.length / 1e6)}`;
	$("h1").textContent = `${q.name} is looking for a moment`;
	$("aside").insertAdjacentHTML(
		"beforeend",
		`<p>Private viewing${q.save ? ", optional saving" : ""}${q.edit ? ", optional private film editing" : ""}. Expires ${date(q.expires)}. Requester name is self-reported.</p><button id=keep>Keep private</button>`,
	);
	click("#keep", decline);
}
function decline() {
	show(
		'<aside><h1>Kept private</h1><p>No clip sent.</p><a href="/">Back home</a></aside>',
	);
}
function consent(
	id: string,
	key: string,
	q: Query,
	blob: Blob,
	shift: number,
	length: number,
) {
	show(
		`<section><video playsinline loop controls></video></section><aside><em>Final preview · MP4</em><h1>Share with <strong></strong>?</h1><p>This exact clip includes first-channel audio. Private viewing until ${date(q.expires)}. ${q.edit ? "Editing is optional." : "No edited films."} A viewer can still copy playback. Withdrawal cannot recall downloads.</p>${q.save ? "<label><input type=checkbox id=save> Allow saving this excerpt</label>" : ""}${q.edit ? "<label><input type=checkbox id=editFilm> Allow the requester to combine this clip and sound with other angles and save a private MP4. This also allows saving the excerpt.</label>" : ""}<div class=trace><em>What leaves your phone</em><div>Original file<b>0 B</b></div><div>Preview with audio<b>${blob.size.toLocaleString()} B</b></div><div role=status id=transfer>Nothing uploaded</div></div><button class=primary id=approve>Share these ${Number(length.toFixed(2))} seconds</button><button id=keep>Keep private</button></aside>`,
	);
	$("strong").textContent = q.name;
	$<HTMLVideoElement>("video").src = url(blob);
	click("#keep", decline);
	const grant = secret(),
		receipt = secret();
	if (q.edit) {
		field("editFilm").onchange = () => {
			if (field("editFilm").checked) field("save").checked = true;
		};
		field("save").onchange = () => {
			if (!field("save").checked) field("editFilm").checked = false;
		};
	}
	let rights: boolean | undefined, editing: boolean | undefined;
	click("#approve", async () => {
		const btn = field("approve");
		btn.disabled = true;
		field("keep").disabled = true;
		rights ??= q.save && field("save").checked;
		editing ??= Boolean(q.edit && rights && field("editFilm").checked);
		if (q.edit) field("editFilm").disabled = true;
		if (q.save) field("save").disabled = true;
		try {
			const transfer = $("#transfer");
			transfer.textContent = "1 / 3 · Verifying and authorizing the preview…";
			const sha = await digest(blob);
			await api(`${id}/approve`, key, {
				receipt,
				grant,
				revision: 1,
				consent: 1,
				shift: micro(shift),
				length: micro(length),
				save: rights,
				edit: editing,
				sha,
				bytes: blob.size,
				audio: true,
				type: "video/mp4",
			});
			sessionStorage.setItem("receipt", JSON.stringify({ id, receipt }));
			transfer.textContent = cloud
				? "2 / 3 · Sending excerpt to private S3…"
				: "2 / 3 · Sending excerpt to the local server…";
			await api(`${id}/stage`, grant, blob);
			transfer.textContent = "3 / 3 · Confirming the stored clip…";
			await api(`${id}/complete`, receipt);
			receiptPage(id, receipt, {
				bytes: blob.size,
				length,
				save: rights,
				edit: editing,
			});
		} catch (e) {
			if (String(e).includes("expired or unavailable")) {
				if (
					JSON.parse(sessionStorage.getItem("receipt") ?? "null")?.receipt ===
					receipt
				)
					sessionStorage.removeItem("receipt");
				show(
					'<aside><h1>Link expired or unavailable</h1><p>Ask the host for a fresh invitation.</p><a href="/">Return home</a></aside>',
				);
				return;
			}
			btn.disabled = false;
			$("#transfer").textContent = "Transfer unconfirmed. Retry or withdraw.";
			btn.textContent = "Retry approved transfer";
			note(e);
			field("keep").disabled = false;
			field("keep").textContent = "Stop and withdraw";
			click("#keep", async () => {
				await api(`${id}/withdraw`, receipt);
				sessionStorage.removeItem("receipt");
				home();
			});
		}
	});
}
function receiptPage(
	id: string,
	receipt: string,
	info?: { bytes: number; length: number; save: boolean; edit: boolean },
) {
	show(
		"<aside><em>Private receipt</em><h1>Manage your clip</h1><p>Keep this tab. Withdrawal removes the hosted copy. Issued playback links can last up to 10 seconds. Saved copies and downloaded edits remain.</p><button id=withdraw>Withdraw clip</button></aside>",
	);
	if (info)
		$("#withdraw").insertAdjacentHTML(
			"beforebegin",
			`<div class=trace><em>${cloud ? "Private S3 · Mumbai" : "Local server"} / Confirmed</em><div>Original file<b>0 B sent</b></div><div>${time(info.length)} excerpt<b>${info.bytes.toLocaleString()} B</b></div><div>Access<b>${info.edit ? "View, save and edit" : info.save ? "View and save" : "View only"}</b></div></div>`,
		);
	click("#withdraw", async () => {
		await api(`${id}/withdraw`, receipt);
		sessionStorage.removeItem("receipt");
		show(
			"<aside><h1>Clip withdrawn</h1><p>The hosted copy was removed.</p></aside>",
		);
	});
}
async function boot() {
	if (location.hash === "#recover") {
		show(
			"<aside><h1>Matching the sample</h1><p>Finding the other camera by sound…</p></aside>",
		);
		await sampleMatch(true);
		return;
	}
	const [, id, key] = location.hash.split("/");
	if (location.hash.startsWith("#guest/")) {
		history.replaceState(null, "", "/");
		if (!/^[a-f0-9-]{36}$/.test(id) || !/^[a-f0-9]{64}$/.test(key))
			throw Error("Invalid invitation");
		receive(id, key, await api<Query>(`${id}/query`, key));
		return;
	}
	const receipt = sessionStorage.getItem("receipt"),
		room = sessionStorage.getItem("owner");
	if (receipt) {
		const r = JSON.parse(receipt);
		receiptPage(r.id, r.receipt);
	} else if (room) waiting(JSON.parse(room));
	else home();
}
boot().catch((e) => {
	show(
		'<aside><h1>Cannot open request</h1><a href="/">Return home</a></aside>',
	);
	note(e);
});
window.addEventListener("hashchange", () => {
	if (location.hash.startsWith("#guest/") || location.hash === "#recover")
		location.reload();
});
