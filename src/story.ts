import { analyze } from "./analysisView";
import { architecture } from "./architecture";
import { read } from "./media";
import {
	concert,
	credit,
	sampleFile,
	sampleFocus,
	sampleLength,
	sampleName,
	samplePreview,
	sampleTimes,
} from "./sample";

const icon = (d: string) =>
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const play = icon("M6 4v16l13-8Z"),
	wave = icon("M2 10v4m4-7v10m4-15v20m4-17v14m4-11v8m4-6v4");
export const story = `
<div class="cinema">
<div class="concert" aria-hidden="true"></div>
<nav aria-label="Explore"><button id=explain>How it works</button><button id=tech>${wave}Technical view</button></nav>
<div class="intro">
<em>A winter sangeet</em>
<h1>Dadaji<br><i>danced.</i></h1>
<p>The one time he got up to dance, someone stepped in front of your phone. Afterframe uses the sound you caught to find that moment in another guest’s video.</p>
<div class=actions><button id=demo class=primary>${play}Try the demo</button><label class="pick">${icon("M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6")}Find my moment<input id=host type=file accept="video/*,audio/*"></label>
</div>
<p class=privacy>${icon("M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3")}${sampleLength}-second ${concert ? "concert " : ""}demo · Your own video stays on this device.</p>
</div>
<div class="transport"><button id=listen aria-label="Play sample audio">${play}</button>
<div class=trackName><strong>${sampleName}</strong><small>${concert ? "Audience recording" : "Festival recording"}</small></div>
<div class="soundline"><canvas height=100 width=1800 aria-hidden="true"></canvas><div class="needle"></div>
<input type=range id=position aria-label="Sample audio position" min=0 max=10 step=.01 value=0></div>
<time><strong>00:00</strong> <b>/ 00:10</b></time>
<button id=mute aria-label="Mute sample audio">${icon("M3 9v6h4l5 4V5L7 9H3M16 8q4 4 0 8m3-11q7 7 0 14")}</button>
</div>
</div>
<div class="chapter" id="story">
<div class="narrative"><em>How it works</em><h2 tabindex="-1">${concert ? "Six" : "Eight"} seconds.<br>One more look.</h2>
<div class="beats">
<button aria-pressed=true><small>01</small><strong>${concert ? "The lost shot" : "The blocked view"}</strong><span>${concert ? "One fan loses the singer mid-song. Listen closely. The music never stops." : "You hear everyone cheer, but the screen goes dark. Mark the moment by sound."}</span></button>
<button aria-pressed=false><small>02</small><strong>The sound match</strong><span>${concert ? "Both phones heard the same beat. AFTERFRAME uses it to line up the two recordings." : "Your cousin started filming early. The same beat in both recordings tells us where to line them up."}</span></button>
<button aria-pressed=false><small>03</small><strong>The missing angle</strong><span>${concert ? "A second fan kept filming. See the singer again with the sound from the first phone." : "With your cousin’s permission, keep your family’s cheers and switch to the view of Dadaji dancing."}</span></button>
</div><button id=inspect>${wave}Explore the architecture ${icon("M3 12h18m-7-7 7 7-7 7")}</button></div>
<section class=sample aria-label="${sampleName} sample">
<figure><video muted playsinline preload=auto src="${sampleFile("house")}#t=${sampleFocus}"></video>
<video muted playsinline preload=auto src="${sampleFile("stage")}#t=${sampleTimes(sampleFocus)[1]}"></video>
<small>Original</small><small>Stage</small>
<div class=divider aria-hidden=true>${icon("m8 8-4 4 4 4m8-8 4 4-4 4")}</div>
<input id=split type=range min=0 max=100 value=85 aria-label="Compare camera views">
<figcaption>Drag to compare</figcaption></figure>
<div class=row><small>Sample</small><input id=scrub aria-label="Sample time" type=range min=0 max=10 step=.01 value=${sampleFocus}><output for=scrub>${sampleFocus.toFixed(2)} s</output></div>
${credit}</section>
</div><div class=endcap><button id="recoverSample">Recover the sample ${icon("M5 19 19 5M6 5h13v13")}</button><button id=device>Test this device with sample footage</button></div>
<dialog aria-labelledby=labTitle></dialog>`;

export function mountStory(root: HTMLElement, note: (v: string) => void) {
	const get = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
		root.querySelector<T>(s) as T;
	const sample = get<HTMLElement>(".sample");
	samplePreview(sample);
	const reduce = matchMedia("(prefers-reduced-motion: reduce)");
	get("#explain").onclick = () => {
		get("#story h2").focus({ preventScroll: true });
		get("#story").scrollIntoView({
			behavior: reduce.matches ? "instant" : "smooth",
		});
	};
	const split = get<HTMLInputElement>("#split");
	const beats = Array.from(
		root.querySelectorAll<HTMLButtonElement>(".beats button"),
	);
	let frame = 0;
	const select = (idx: number) =>
		beats.forEach((button, i) => {
			button.setAttribute("aria-pressed", String(idx === i));
		});
	split.addEventListener("input", () => {
		cancelAnimationFrame(frame);
		select(+split.value > 72 ? 0 : +split.value < 28 ? 2 : 1);
	});
	beats.forEach((button, i) => {
		button.onclick = () => {
			select(i);
			cancelAnimationFrame(frame);
			const start = performance.now(),
				from = +split.value,
				to = [85, 50, 12][i];
			function step(now: number) {
				const t = reduce.matches ? 1 : Math.min(1, (now - start) / 620);
				split.value = String(from + (to - from) * (1 - (1 - t) ** 3));
				split.oninput?.call(split, new Event("input"));
				if (t < 1) frame = requestAnimationFrame(step);
			}
			frame = requestAnimationFrame(step);
		};
	});
	const audio = new Audio(sampleFile("house"));
	const pos = get<HTMLInputElement>("#position"),
		line = get<HTMLElement>(".soundline");
	const canvas = get<HTMLCanvasElement>(".soundline canvas");
	const ctx = canvas.getContext("2d");
	let house: Float32Array | undefined,
		closed = false;
	let playFrame = 0;
	const tick = () => {
		if (closed) return;
		const t = Math.min(10, audio.currentTime);
		pos.value = String(t);
		line.style.setProperty("--at", `${t * 10}%`);
		get("time strong").textContent =
			`00:${Math.floor(t).toString().padStart(2, "0")} `;
		if (t >= 10 && !audio.paused) audio.pause();
	};
	const update = () => {
		tick();
		if (!closed && !audio.paused && !reduce.matches)
			playFrame = requestAnimationFrame(update);
	};
	audio.ontimeupdate = tick;
	audio.onplay = () => {
		if (closed) return;
		update();
		get("#listen").innerHTML = icon("M8 5v14M16 5v14");
		get("#listen").ariaLabel = "Pause sample audio";
	};
	audio.onpause = () => {
		cancelAnimationFrame(playFrame);
		if (!closed) {
			get("#listen").innerHTML = play;
			get("#listen").ariaLabel = "Play sample audio";
		}
	};
	get("#listen").onclick = () => {
		if (!audio.paused) return audio.pause();
		if (audio.currentTime >= 9.99) audio.currentTime = 0;
		audio.play().catch(() => {
			if (!closed) note("Audio unavailable. Try the demo or choose a file.");
		});
	};
	pos.oninput = () => {
		audio.currentTime = +pos.value;
		tick();
	};
	get("#mute").onclick = () => {
		audio.muted = !audio.muted;
		get("#mute").innerHTML = audio.muted
			? icon("M3 9v6h4l5 4V5L7 9H3m13 0 6 6m0-6-6 6")
			: icon("M3 9v6h4l5 4V5L7 9H3M16 8q4 4 0 8m3-11q7 7 0 14");
		get("#mute").ariaLabel = audio.muted
			? "Unmute sample audio"
			: "Mute sample audio";
	};
	const load = async (name: string) => {
		const response = await fetch(sampleFile(name));
		if (!response.ok) throw Error();
		return (await read(await response.blob())).pcm;
	};
	const draw = () => {
		if (!ctx || !house) return;
		const w = Math.round(line.clientWidth * 2) || 900;
		canvas.width = w;
		const peaks = [];
		for (let i = 0; i < w; i += 8) {
			let sum = 0;
			const a = Math.floor((80000 * i) / w),
				b = Math.min(80000, Math.floor((80000 * (i + 8)) / w));
			for (let j = a; j < b; j++) sum += house[j] ** 2;
			peaks.push(Math.sqrt(sum / (b - a)));
		}
		const floor = Math.min(...peaks) * 0.94;
		const max = Math.max(...peaks, 0.001) - floor;
		ctx.fillStyle = "#fff";
		peaks.forEach((v, i) => {
			const h = 4 + 92 * ((v - floor) / max) ** 1.15;
			ctx.fillRect(i * 8, 50 - h / 2, 4, h);
		});
	};
	const observer = new ResizeObserver(draw);
	observer.observe(line);
	load("house")
		.then((pcm) => {
			if (!closed) {
				house = pcm;
				draw();
			}
		})
		.catch(() => line.classList.add("fallback"));
	const dialog = get<HTMLDialogElement>("dialog");
	const inspect = () => {
		audio.pause();
		architecture(dialog, () =>
			analyze(
				dialog,
				async () => Promise.all([house ?? load("house"), load("stage")]),
				() => get("#demo").click(),
			),
		);
	};
	get("#tech").onclick = get("#inspect").onclick = inspect;
	return () => {
		closed = true;
		cancelAnimationFrame(playFrame);
		observer.disconnect();
		cancelAnimationFrame(frame);
		dialog.close();
		audio.pause();
		audio.removeAttribute("src");
		audio.load();
	};
}
