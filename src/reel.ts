import { sampleFocus, sampleLength, sampleStart, sampleTimes } from "./sample";

export const graphic = (d: string) =>
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const now = (t: number) => "00:" + String(Math.floor(t)).padStart(2, "0");
export function peaks(
	canvas: HTMLCanvasElement,
	data: Float32Array,
	color = "#fff",
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const { width: w, height: h } = canvas;
	ctx.clearRect(0, 0, w, h);
	const count = Math.max(48, Math.round(canvas.clientWidth / 4));
	const bins = Array.from({ length: count }, (_, i) => {
		let energy = 0;
		const a = Math.floor((i * data.length) / count),
			b = Math.floor(((i + 1) * data.length) / count);
		for (let j = a; j < b; j++) energy += data[j] ** 2;
		return Math.sqrt(energy / (b - a));
	});
	const max = Math.max(...bins, 0.0001);
	ctx.fillStyle = color;
	const gap = w / bins.length;
	bins.forEach((v, i) => {
		const height = 3 + ((h - 4) * v) / max;
		ctx.fillRect(i * gap, (h - height) / 2, gap * 0.56, height);
	});
}
export function mountReel(root: HTMLElement, note: (s: string) => void) {
	const get = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
		root.querySelector<T>(s) as T;
	const [a, b] = root.querySelectorAll("video"),
		split = get<HTMLInputElement>("#split"),
		pos = get<HTMLInputElement>("#position"),
		stage = get(".sample"),
		sound = get("#mute"),
		play = get("#listen");
	const reduce = matchMedia("(prefers-reduced-motion: reduce)");
	const focus = sampleFocus - sampleStart;
	let auto = !reduce.matches,
		secondary = false,
		muted = true,
		frame = 0,
		animation = 0,
		delay = 0,
		offset = sampleTimes(sampleStart)[1] - sampleStart,
		started = false;
	function wipe(n: number) {
		stage.classList.toggle("solo", n <= 1 || n >= 99);
		split.value = String(n);
		stage.style.setProperty("--split", split.value + "%");
		split.setAttribute(
			"aria-valuetext",
			`${split.value}% original, ${100 - Number(split.value)}% stage`,
		);
		get("#original").setAttribute("aria-pressed", String(n >= 99));
		get("#clear").setAttribute("aria-pressed", String(n <= 1));
	}
	function move(to: number, duration = 450) {
		cancelAnimationFrame(animation);
		if (reduce.matches) return wipe(to);
		const from = +split.value,
			start = performance.now();
		function draw(t: number) {
			const r = Math.min(1, Math.max(0, (t - start) / duration));
			wipe(from + ((to - from) * (1 - Math.cos(r * Math.PI))) / 2);
			if (r < 1) animation = requestAnimationFrame(draw);
		}
		animation = requestAnimationFrame(draw);
	}
	function display(t: number) {
		pos.value = String(t);
		get(".soundline").style.setProperty(
			"--at",
			(pos.valueAsNumber / sampleLength) * 100 + "%",
		);
		get("time").textContent = now(t) + " / " + now(sampleLength);
		pos.setAttribute("aria-valuetext", t.toFixed(2) + " seconds");
	}
	const clock = () => Math.max(0, a.currentTime - sampleStart);
	function seek(t: number) {
		a.currentTime = sampleStart + t;
		b.currentTime = Math.max(0, sampleStart + t + offset);
		display(t);
	}
	function pause() {
		stage.classList.remove("revealed");
		clearTimeout(delay);
		cancelAnimationFrame(frame);
		a.pause();
		b.pause();
		play.innerHTML = graphic("M6 4v16l13-8Z");
		play.ariaLabel = "Play sample audio";
	}
	function reset() {
		pause();
		auto = false;
		seek(focus);
		move(46);
	}
	function tick() {
		if (!stage.isConnected) return;
		const t = clock();
		if (t >= sampleLength - 0.025 || a.ended) {
			if (auto) reset();
			else {
				pause();
				display(sampleLength);
			}
			return;
		}
		if (a.paused) return;
		if (
			!a.seeking &&
			!b.seeking &&
			Math.abs(b.currentTime - a.currentTime - offset) > 0.07
		) {
			if (secondary && !muted) a.currentTime = b.currentTime - offset;
			else b.currentTime = a.currentTime + offset;
		}
		if (auto) {
			const r = Math.min(1, Math.max(0, (t - focus - 0.05) / 1.1));
			stage.classList.toggle("revealed", r === 1);
			wipe((100 * (1 + Math.cos(r * Math.PI))) / 2);
		}
		display(t);
		frame = requestAnimationFrame(tick);
	}
	async function start() {
		clearTimeout(delay);
		cancelAnimationFrame(frame);
		if (+pos.value >= sampleLength - 0.03) seek(0);
		try {
			await Promise.all([a.play(), b.play()]);
			if (a.paused || !stage.isConnected) return;
			play.innerHTML = graphic("M8 5v14M16 5v14");
			play.ariaLabel = "Pause sample audio";
			tick();
		} catch (e) {
			if (stage.isConnected && (e as Error).name !== "AbortError") {
				pause();
				auto = false;
				wipe(46);
				note("Press play to start both recordings.");
			}
		}
	}
	function volume() {
		a.muted = muted || secondary;
		b.muted = muted || !secondary;
		sound.innerHTML = graphic(
			"M3 9v6h4l5 4V5L7 9H3" +
				(muted ? "m13 0 6 6m0-6-6 6" : "M16 8q4 4 0 8m3-11q7 7 0 14"),
		);
		sound.ariaLabel = muted ? "Turn on sound" : "Mute sound";
		get("#linkedSound").textContent = muted ? "Turn on sound" : "Mute sound";
		get("#linkedSource").textContent = get("#audioSource").textContent =
			secondary ? "Audio · Second" : "Audio · Original";
	}
	function manual() {
		stage.classList.remove("revealed");
		auto = false;
		clearTimeout(delay);
		cancelAnimationFrame(animation);
	}
	split.onpointerdown = manual;
	split.oninput = () => {
		manual();
		wipe(+split.value);
	};
	pos.oninput = () => {
		manual();
		seek(+pos.value);
	};
	get("#original").onclick = () => {
		manual();
		move(100);
	};
	get("#clear").onclick = () => {
		manual();
		move(0);
	};
	get("#resetFrame").onclick = reset;
	function replay() {
		pause();
		auto = !reduce.matches;
		seek(0);
		wipe(auto ? 100 : 46);
		void start();
	}
	get("#replayStory").onclick = replay;
	play.onclick = () => {
		if (a.paused) {
			clearTimeout(delay);
			void start();
		} else pause();
	};
	sound.onclick = () => {
		muted = !muted;
		volume();
		if (!muted && a.paused) void start();
	};
	get("#audioSource").onclick = () => {
		secondary = !secondary;
		muted = false;
		volume();
		if (a.paused) void start();
	};
	get("#speed").onclick = () => {
		a.playbackRate = b.playbackRate = a.playbackRate === 1 ? 0.5 : 1;
		get("#speed").textContent = a.playbackRate + "×";
	};
	get("#full").onclick = async () => {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else if (stage.requestFullscreen) await stage.requestFullscreen();
			else stage.classList.toggle("expanded");
		} catch {
			stage.classList.toggle("expanded");
		}
	};
	function ready() {
		if (started || ![a, b].every((v) => v.readyState >= 2)) return;
		started = true;
		if (auto)
			delay = window.setTimeout(() => {
				if (
					auto &&
					stage.getBoundingClientRect().bottom > 0 &&
					!document.hidden &&
					!root.querySelector("dialog[open]")
				)
					replay();
			}, 650);
	}
	for (const video of [a, b]) {
		video.onloadeddata = video.oncanplay = ready;
		video.onerror = () => {
			pause();
			const cap = get("figcaption");
			cap.hidden = false;
			cap.textContent = "Sample unavailable. You can still open Studio.";
		};
	}
	get("#linkedSound").onclick = () => sound.click();
	get("#linkedSource").onclick = () => get("#audioSource").click();
	get("#linkedPlay").onclick = () => play.click();
	function shortcuts(e: KeyboardEvent) {
		if (
			e.altKey ||
			e.ctrlKey ||
			e.metaKey ||
			e.repeat ||
			root.querySelector("dialog[open]")
		)
			return;
		const target = e.target as HTMLElement;
		if (target.closest("a,button,input,summary,[contenteditable]")) return;
		const box = stage.getBoundingClientRect();
		if (box.bottom < 80 || box.top > innerHeight) return;
		const key = { "1": "#original", "2": "#clear", " ": "#listen", m: "#mute" }[
			e.key
		];
		if (key) {
			e.preventDefault();
			get(key).click();
		}
	}
	document.addEventListener("keydown", shortcuts);
	volume();
	wipe(46);
	display(focus);
	ready();
	// Both surfaces use these same videos. Check current layout, since a pending
	// scroll notification can arrive just after a reduced-motion match starts.
	const linked = get(".linked");
	const visible = (el: HTMLElement) => {
		const rect = el.getBoundingClientRect();
		return rect.bottom > 0 && rect.top < innerHeight && rect.height > 0;
	};
	const observer = new IntersectionObserver(() => {
		if (!visible(stage) && !visible(linked)) pause();
	});
	observer.observe(stage);
	observer.observe(linked);
	function hide() {
		if (document.hidden) pause();
	}
	document.addEventListener("visibilitychange", hide);
	return {
		pause,
		seek,
		start,
		clock,
		align(delta: number) {
			manual();
			offset = delta;
			seek(0);
			wipe(46);
		},
		destroy() {
			cancelAnimationFrame(animation);
			pause();
			observer.disconnect();
			document.removeEventListener("keydown", shortcuts);
			document.removeEventListener("visibilitychange", hide);
			for (const v of [a, b]) {
				v.oncanplay = v.onloadeddata = v.onerror = null;
				v.removeAttribute("src");
				v.load();
			}
		},
	};
}
