import { type mountReel, peaks } from "./reel";
import { sampleLength, sampleQuery, sampleStart } from "./sample";
import { describeSound, find, verifyAlignment } from "./signal";

export function fingerprints(
	root: HTMLElement,
	load: () => Promise<Float32Array[]>,
	reel: ReturnType<typeof mountReel>,
) {
	const get = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
		root.querySelector<T>(selector) as T;
	const strips = Array.from(
		root.querySelectorAll<HTMLCanvasElement>(".print canvas"),
	);
	const status = get("#syncState"),
		button = get("#sync"),
		desk = get(".prints");
	const linked = get(".linked");
	const screens = Array.from(linked.querySelectorAll("canvas"));
	const videos = root.querySelectorAll("video");
	function snapshot() {
		if (linked.hidden) return;
		screens.forEach((screen, i) => {
			const v = videos[i],
				ctx = screen.getContext("2d");
			if (!ctx || v.readyState < 2) return;
			const scale = Math.min(
				screen.width / v.videoWidth,
				screen.height / v.videoHeight,
			);
			const w = scale * v.videoWidth,
				h = scale * v.videoHeight;
			ctx.drawImage(v, (screen.width - w) / 2, (screen.height - h) / 2, w, h);
		});
	}
	const wave = get<HTMLCanvasElement>(".soundline canvas");
	let frame = 0,
		closed = false;
	let sound: Float32Array[] | undefined;
	function tick() {
		if (closed || linked.hidden) return;
		cancelAnimationFrame(frame);
		const play = get("#linkedPlay"),
			label = videos[0].paused ? "Play both" : "Pause both";
		if (play.textContent !== label) play.textContent = label;
		snapshot();
		desk.style.setProperty(
			"--head",
			Math.min(100, (reel.clock() / sampleLength) * 100) + "%",
		);
		if (
			reel.clock() < sampleLength - 0.03 &&
			!get<HTMLVideoElement>("video").paused
		)
			frame = requestAnimationFrame(tick);
	}
	for (const event of ["playing", "pause", "seeked"])
		videos[0].addEventListener(event, tick);
	const paint = () => {
		if (!sound) return;
		peaks(wave, sampleQuery(sound[0]), "#ffffffbb");
		peaks(
			get<HTMLCanvasElement>(".soundline canvas+canvas"),
			sampleQuery(sound[0]),
			"#ff945d",
		);
		strips.forEach((canvas, i) => {
			if (sound) peaks(canvas, sound[i]);
		});
	};
	load()
		.then((samples) => {
			if (!closed) {
				sound = samples;
				paint();
			}
		})
		.catch(() => {
			status.textContent = "Audio wasn’t available. Try synchronizing again.";
		});
	const resize = new ResizeObserver(paint);
	resize.observe(wave);
	button.onclick = async () => {
		button.disabled = true;
		cancelAnimationFrame(frame);
		reel.pause();
		get(".linkedTools").hidden = linked.hidden = true;
		for (const strip of strips)
			for (const animation of strip.getAnimations()) animation.cancel();
		desk.classList.remove("running", "matched");
		const started = performance.now();
		status.textContent = "Comparing sound patterns…";
		try {
			const [first, second] = await load();
			if (closed) return;
			sound = [first, second];
			paint();
			const reference = sampleQuery(first);
			const hit = find(describeSound(reference), describeSound(second));
			if (hit.decision !== "candidate")
				throw Error("This browser couldn’t find a consistent match.");
			const start = hit.offsetUs / 1e6;
			const shift = start - sampleStart;
			const from = Math.round(start * 8000);
			const check = verifyAlignment(
				reference,
				second.slice(from, from + reference.length),
			);
			const elapsed = performance.now() - started;
			const offset = (shift >= 0 ? "+" : "") + shift.toFixed(3) + " s";
			get(".print:last-child output").textContent = offset;
			const rows = [
				["Method", hit.method.replaceAll("-", " ")],
				["Selection", sampleLength.toFixed(2) + " s"],
				["Second recording starts match at", start.toFixed(3) + " s"],
				["Relative offset", offset],
				["Correlation", hit.score.toFixed(3)],
				[
					"Timing check",
					check.reliable
						? `${check.anchors} anchors verified`
						: "Review manually",
				],
				["Local processing", Math.round(elapsed) + " ms"],
				["Original uploaded", "0 B"],
				["AWS request", "None · local demo"],
			];
			get("dl").innerHTML = rows
				.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
				.join("");
			const masks = strips.map((canvas, i) => {
				const seconds = i ? start : sampleStart;
				const duration = (i ? second : first).length / 8000;
				const end = (seconds + sampleLength) / duration;
				canvas.style.setProperty("--from", (seconds / duration) * 100 + "%");
				canvas.style.setProperty("--to", end * 100 + "%");
				return { canvas, seconds, duration };
			});
			desk.classList.add("matched");
			const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
			const animations = masks.map(({ canvas, seconds, duration }) =>
				canvas.animate(
					[
						{ transform: "none" },
						{
							transform: `translateX(${(-seconds / sampleLength) * 100}%) scaleX(${duration / sampleLength})`,
						},
					],
					{
						duration: reduce ? 0 : 1150,
						delay: reduce ? 0 : 550,
						easing: "cubic-bezier(.22,.8,.28,1)",
						fill: "forwards",
					},
				),
			);
			status.textContent =
				"Matching sections highlighted. Aligning the two tracks…";
			await Promise.all(animations.map((a) => a.finished));
			if (closed) return;
			reel.align(shift);
			get(".linkedTools").hidden = linked.hidden = false;
			desk.classList.add("running");
			status.textContent = `03 / The connection · ${sampleLength} seconds matched · ${Math.round(Math.abs(shift) * 1000)} ms apart. Both videos now share one playhead.`;
			button.textContent = "Synchronize again";
			if (!document.hidden && !root.querySelector("dialog[open]"))
				await reel.start();
			tick();
		} catch (e) {
			status.textContent = e instanceof Error ? e.message : "Try again.";
			button.textContent = "Retry match";
		} finally {
			button.disabled = false;
		}
	};
	return () => {
		closed = true;
		for (const event of ["playing", "pause", "seeked"])
			videos[0].removeEventListener(event, tick);
		resize.disconnect();
		cancelAnimationFrame(frame);
	};
}
