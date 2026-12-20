import { gsap } from "gsap";
import {
	bytes,
	type Case,
	experiment,
	features,
	host,
	rate,
} from "./experiment";
import "./signal.css";

const columns = features.length / 56;
function wave(canvas: HTMLCanvasElement, data: Float32Array, color: string) {
	const ctx = canvas.getContext("2d")!;
	const w = canvas.width,
		h = canvas.height;
	ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = color;
	for (let x = 0; x < w; x += 5) {
		let peak = 0;
		for (
			let i = Math.floor((data.length * x) / w);
			i < Math.floor((data.length * (x + 5)) / w);
			i++
		)
			peak = Math.max(peak, Math.abs(data[i]));
		const y = Math.max(1, Math.min(peak * 1.05, 0.5) * h);
		ctx.fillRect(x, h / 2 - y, 3, y * 2);
	}
}
function spectrum(c: HTMLCanvasElement) {
	const ctx = c.getContext("2d")!;
	const pixels = ctx.createImageData(columns, 56);
	for (let x = 0; x < columns; x++)
		for (let y = 0; y < 56; y++) {
			const n = Math.max(0, Math.min(1, (features[x * 56 + y] + 0.28) / 2.8));
			pixels.data.set(
				[24 + 231 * n ** 0.7, 22 + 180 * n * n, 20 + 108 * n ** 4, 255],
				((55 - y) * columns + x) * 4,
			);
		}
	ctx.putImageData(pixels, 0, 0);
}
const track = (name: string, id: string, extra = "") =>
	`<div class="mono split"><span class="${id === "a" ? "hot" : "cool"}">${name}</span><span>${extra}</span></div><canvas id="${id}" width="1100" height="145" aria-hidden="true"></canvas>`;
export function signalLab(root: HTMLElement, match: boolean) {
	const get = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
		root.querySelector(s) as T;
	let data = experiment("shared");
	root.innerHTML = `<div class="intro"><h1>${match ? "Slide time <i>into place.</i>" : "From sound to <i>fingerprint.</i>"}</h1>
 <p>${match ? "Two microphones hear the same dance at different times. Slide the guest track or let the actual matcher find the offset." : "Choose 3–15 seconds around the blocked view. Your browser turns sound into a pattern the other phone can search for."}</p></div>
 <div class="lab"><div class="console">
 <div class="split"><small>Generated sound · ${match ? "Live matcher" : "8 seconds"}</small><button id="listen">Hear the phrase</button></div>
 <div class="plot">${track("A / Original", "a", "8 kHz mono")}
 ${match ? track("B / Guest", "b", '<output id="bpos"></output>') : '<div class="split mono"><span>Frequency bands</span><span class="hot">56 × 794</span></div><canvas id="heat" width="794" height="56" aria-label="Frequency intensity over time. Bright lines are stronger bands."></canvas>'}
 <span class="cursor"></span></div>
 <label class="mono" for="shift">${match ? "Guest start" : "Inspect a 64 ms window"} · <output id="seconds"></output></label>
 <input id="shift" type="range" min="0" max="${match ? data.max : columns - 1}" step="1" value="${match ? 0 : 195}">
 ${match ? '<div class="options"><button data-case="shared" aria-pressed="true">Same dance</button><button data-case="repeated" aria-pressed="false">Repeated song</button><button data-case="different" aria-pressed="false">Different event</button></div>' : '<canvas width="1008" height="88" id="slice" aria-label="56 frequency bands at the selected instant"></canvas>'}
 </div>
 <aside class="notes">${
		match
			? `<small>Correlation · −1 to +1</small><output id="score"></output><div class="meter"><div></div></div>
 <h2 id="verdict"></h2><p role="status" id="why"></p><button id="align" class="primary">Find the match</button>`
			: `<h2>What leaves the phone?</h2><p>We decode to 8,000 samples a second. Every 10 ms, a web worker applies a 512-point Fourier transform to 64 ms of sound and measures 56 frequency bands.</p>
 <div class="counts"><div>Original video <strong>0 B sent</strong></div><div>Quantized pattern <strong>${bytes.length.toLocaleString("en-US")} B</strong></div><div>Base64 field <strong>${(4 * Math.ceil(bytes.length / 3)).toLocaleString("en-US")} B</strong></div></div>
 <p>The app sends this pattern and request details only when you invite a guest. Keep the link private. Sound patterns can be recognizable.</p>`
 }
 </aside></div>
 <div class="actions"><button class="primary" data-to="${match ? "aws" : "match"}">${match ? "Trace the AWS request" : "Compare two phones"} →</button></div>`;
	const slider = get<HTMLInputElement>("#shift"),
		play = get("#listen");
	const marker = get(".cursor");
	const set = (s: string, v: string) => {
		get(s).textContent = v;
	};
	wave(get<HTMLCanvasElement>("#a"), host, "#ffa36a");
	if (!match) spectrum(get<HTMLCanvasElement>("#heat"));
	let ctx: AudioContext | undefined,
		source: AudioBufferSourceNode | undefined,
		frame = 0;
	let slide: gsap.core.Tween | undefined;
	function stop() {
		cancelAnimationFrame(frame);
		if (source) {
			source.onended = null;
			source.stop();
			source = undefined;
		}
		play.textContent = match ? "Hear both tracks" : "Hear the phrase";
		marker.style.left = match
			? "50%"
			: (Number(slider.value) / columns) * 100 + "%";
	}
	function paint() {
		const at = Number(slider.value);
		slider.setAttribute("aria-valuetext", (at / 100).toFixed(2) + " seconds");
		set("#seconds", (at / 100).toFixed(2) + " s");
		if (match) {
			const score = data.score(at);
			wave(
				get<HTMLCanvasElement>("#b"),
				data.track.subarray(at * 80, at * 80 + host.length),
				"#89e4cf",
			);
			set("#score", score.toFixed(3));
			get(".meter div").style.width = Math.max(0, score * 100) + "%";
			set(
				"#bpos",
				(at / 100).toFixed(2) + " s → " + (at / 100 + 8).toFixed(2) + " s",
			);
		} else {
			marker.style.left = (at / columns) * 100 + "%";
			const c = get<HTMLCanvasElement>("#slice"),
				g = c.getContext("2d")!;
			g.clearRect(0, 0, c.width, c.height);
			g.fillStyle = "#ffac71";
			for (let i = 0; i < 56; i++) {
				const height = Math.max(
					2,
					Math.min(88, (features[at * 56 + i] + 1) * 18),
				);
				g.fillRect(i * 18, 88 - height, 13, height);
			}
		}
	}
	function verdict(ran = false) {
		const hit = data.hit;
		const aligned =
			hit.decision === "candidate" && Number(slider.value) === data.frame;
		const [title, detail] = aligned
			? [
					"In sync.",
					`The guest’s ${(data.frame / 100).toFixed(2)} s mark matches the original start. ${data.check?.anchors} timing checks agree. Studio tests for clock drift again before editing.`,
				]
			: !ran
				? [
						"Find the offset.",
						"The worker compares frequency patterns in 10 ms steps. It checks three parts of the overlap and looks for rival peaks. For noisy audio it can also compare sudden changes in sound.",
					]
				: hit.decision === "ambiguous"
					? [
							"Two strong peaks.",
							"The same phrase occurs at 1.25 s and 10.00 s. Both fit. AFTERFRAME holds back and asks for more distinctive sound.",
						]
					: [
							"No reliable match.",
							"This recording doesn’t have enough shared sound. The guest can choose another clip. No gallery video has left their device.",
						];
		set("#verdict", title);
		set("#why", detail);
		set("#align", aligned ? "Reset alignment" : "Find the match");
	}
	slider.oninput = () => {
		slide?.kill();
		stop();
		paint();
		if (match) verdict();
	};
	if (match) {
		for (const btn of root.querySelectorAll<HTMLButtonElement>("[data-case]"))
			btn.onclick = () => {
				for (const other of root.querySelectorAll("[data-case]"))
					other.setAttribute("aria-pressed", String(other === btn));
				data = experiment(btn.dataset.case as Case);
				slider.max = String(data.max);
				slider.value = "0";
				slider.dispatchEvent(new Event("input"));
			};
		get("#align").onclick = () => {
			slide?.kill();
			stop();
			const reset =
				data.hit.decision === "candidate" &&
				Number(slider.value) === data.frame;
			const state = { value: Number(slider.value) },
				target = reset ? 0 : Math.max(0, Math.min(data.max, data.frame));
			const update = () => {
				slider.value = String(Math.round(state.value));
				paint();
			};
			if (document.body.classList.contains("quiet")) {
				state.value = target;
				update();
				verdict(true);
				return;
			}
			slide = gsap.to(state, {
				value: target,
				duration: 0.95,
				ease: "power2.inOut",
				onUpdate: update,
				onComplete: () => verdict(true),
			});
		};
		verdict();
	}
	play.onclick = async () => {
		if (slide?.isActive()) {
			slide.progress(1);
		}
		if (source) {
			stop();
			return;
		}
		try {
			ctx ??= new AudioContext();
			await ctx.resume();
			if (!root.isConnected) return;
			const buffer = ctx.createBuffer(match ? 2 : 1, host.length, rate);
			buffer.getChannelData(0).set(host);
			if (match)
				buffer
					.getChannelData(1)
					.set(
						data.track.subarray(
							+slider.value * 80,
							+slider.value * 80 + host.length,
						),
					);
			source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(ctx.destination);
			const start = ctx.currentTime;
			source.onended = stop;
			source.start();
			play.textContent = "Stop sound";
			function tick() {
				if (ctx && source) {
					const elapsed = ctx.currentTime - start;
					if (!match) {
						slider.value = String(Math.round(elapsed * 100));
						paint();
					}
					marker.style.left = Math.min(100, elapsed * 12.5) + "%";
					frame = requestAnimationFrame(tick);
				}
			}
			tick();
		} catch {
			stop();
			play.textContent = "Audio unavailable";
		}
	};
	stop();
	paint();
	return () => {
		slide?.kill();
		stop();
		void ctx?.close();
	};
}
