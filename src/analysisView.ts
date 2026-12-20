import { concert, sampleLength, sampleQuery, sampleStart } from "./sample";
import { correlationAt, describeSound, find } from "./signal";

function plot(
	pcm: Float32Array,
	data: Float32Array,
	color: string,
	stride: number,
) {
	const wave = document.createElement("canvas"),
		map = document.createElement("canvas");
	for (const c of [wave, map]) {
		c.width = 1600;
		c.height = 152;
	}
	const w = wave.getContext("2d"),
		m = map.getContext("2d");
	if (!w || !m) throw Error();
	w.fillStyle = m.fillStyle = color;
	for (let i = 0; i < 1600; i += stride) {
		const j = i * 60;
		let peak = 0;
		for (let n = j; n < Math.min(j + 60 * stride, pcm.length); n++)
			peak = Math.max(peak, Math.abs(pcm[n]));
		if (j < pcm.length) {
			const h = 2 + 145 * Math.min(1, peak * 1.25);
			w.fillRect(i, 76 - h / 2, stride * 0.64, h);
		}
	}
	for (let i = 0; i < data.length; i++) {
		m.globalAlpha = Math.min(1, Math.max(0, data[i] * 0.65));
		m.fillRect((Math.floor(i / 56) * 4) / 3, 149 - (i % 56) * 2.65, 1.6, 3);
	}
	return { wave, map };
}
export function analyze(
	dialog: HTMLDialogElement,
	load: () => Promise<Float32Array[]>,
	compare: () => void,
) {
	dialog.innerHTML = `<div class="labtop"><em>Technical view</em><button id=closeLab aria-label="Close technical view">×</button></div>
 <h2 id=labTitle>How the match works.</h2>
 <p role=status>Reading the two sample recordings on this device…</p>
 <div class=scope><canvas width=1600 height=440 aria-label="Original and stage recordings on a shared time scale"></canvas>
 <small>01 / Original</small><small>02 / Stage</small></div>
 <div class=readings></div>
 <label class=adjust hidden>Slide the stage track<input type=range id=shift min=0 max=2.25 step=.01 value=0></label>
 <div class=phases><button disabled><small>01</small> Waveforms</button><button disabled><small>02</small> Frequencies</button><button disabled><small>03</small> Alignment</button></div>
 <div class=labActions><button disabled id=replay>Replay analysis</button><button id=watch class=primary>Compare angles</button></div>`;
	const el = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
		dialog.querySelector<T>(s) as T;
	const status = el("p"),
		replay = el("#replay"),
		readings = el(".readings");
	let frame = 0;
	const close = () => {
		cancelAnimationFrame(frame);
		dialog.close();
	};
	el("#closeLab").onclick = close;
	dialog.addEventListener("close", () => cancelAnimationFrame(frame), {
		once: true,
	});
	el("#watch").onclick = () => {
		close();
		compare();
	};
	dialog.showModal();
	const scene = el<HTMLCanvasElement>("canvas");
	load()
		.then(([house, stage]) => {
			if (!dialog.open || !scene.isConnected) return;
			const a = describeSound(house),
				b = describeSound(stage);
			const query = describeSound(sampleQuery(house));
			const hit = find(query, b);
			const shiftBar = el<HTMLInputElement>("#shift");
			const adjust = el(".adjust");
			shiftBar.min = concert ? "-0.4" : "0";
			shiftBar.max = String(
				Math.min(
					2.25,
					(Math.floor((b.length - query.length) / 56) - sampleStart * 100) /
						100,
				),
			);
			if (hit.decision !== "candidate") throw Error();
			const delta = hit.offsetUs / 1e6 - sampleStart;
			const ctx = scene.getContext("2d");
			if (!ctx) throw Error();
			const context = ctx;
			const stride = Math.max(5, Math.round(4000 / scene.clientWidth));
			const plots = [
				plot(house, a, "#ff8954", stride),
				plot(stage, b, "#68ded3", stride),
			];
			const buttons = Array.from(
				dialog.querySelectorAll<HTMLButtonElement>(".phases button"),
			);
			const copy = [
				"Both cameras heard the same performance. Each waveform shows how loud the recording was over time.",
				`Every 10 ms we measure 56 frequency bands. We look for the same ${sampleLength}-second pattern in the other recording.`,
				`The sound at ${sampleStart.toFixed(2)} s appears at ${(hit.offsetUs / 1e6).toFixed(2)} s on the stage camera. Move that track ${delta < 0 ? "right" : "left"} by ${Math.abs(delta).toFixed(2)} s to line up the shots.`,
			];
			let active = -1;
			function paint(ms: number, manual?: number) {
				const phase = ms < 2300 ? 0 : ms < 4800 ? 1 : 2;
				const progress = Math.max(0, Math.min(1, (ms - 4800) / 1400));
				const shift =
					manual ??
					Math.round(delta * (progress ** 2 * (3 - 2 * progress)) * 100) / 100;
				if (active !== phase) adjust.hidden = phase !== 2;
				shiftBar.value = String(shift);
				const score =
					phase === 2
						? correlationAt(
								query,
								b,
								sampleStart * 100 + Math.round(shift * 100),
							).toFixed(3)
						: "";
				shiftBar.setAttribute(
					"aria-valuetext",
					`${Math.abs(shift).toFixed(2)} seconds ${shift < 0 ? "right" : "left"}, correlation ${score}`,
				);
				if (phase !== active) {
					active = phase;
					status.textContent = copy[active];
					buttons.forEach((button, i) => {
						button.setAttribute("aria-pressed", String(active === i));
					});
				}
				const width = 1600 / 12;
				context.clearRect(0, 0, 1600, 440);
				context.fillStyle = "#ffffff15";
				for (let i = 0; i <= 120; i++)
					context.fillRect((i * width) / 10, 0, 1, i % 10 ? 9 : 440);
				plots.forEach(({ wave, map }, i) => {
					const y = 48 + i * 216;
					const left = i ? delta - shift : 0;
					const start = width * (left + sampleStart);
					context.fillStyle = i ? "#68ded313" : "#ff895413";
					context.fillRect(start, y, width * sampleLength, 152);
					context.fillStyle = i ? "#68ded3" : "#ff8954";
					for (const x of [start, start + sampleLength * width])
						context.fillRect(x, y, 3, 152);
					context.drawImage(wave, -i * width * shift, y);
					if (phase === 1) {
						context.save();
						context.beginPath();
						context.rect(0, y, (1600 * (ms - 2300)) / 2500, 152);
						context.clip();
						context.fillStyle = "#100e0e";
						context.fillRect(0, y, 1600, 152);
						context.drawImage(map, 0, y);
						context.restore();
					}
				});
				if (ms < 4800) {
					const x =
						ms < 2300 ? (ms / 2300) * 1600 : ((ms - 2300) / 2500) * 1600;
					context.fillStyle = "#07090999";
					context.fillRect(x, 0, 1600 - x, 440);
					context.fillStyle = "white";
					context.fillRect(x, 0, 3, 440);
				}
				readings.textContent =
					phase === 2
						? `Shift  ${shift < 0 ? "+" : "−"}${Math.abs(shift).toFixed(2)} s     /     Correlation  ${score}`
						: phase === 1
							? "56 bands    /    10 ms step"
							: `8 kHz mono    /    ${sampleLength} s query`;
			}
			shiftBar.oninput = () => {
				cancelAnimationFrame(frame);
				paint(6400, +shiftBar.value);
			};
			const reduce = matchMedia("(prefers-reduced-motion: reduce)");
			function start() {
				cancelAnimationFrame(frame);
				if (reduce.matches) {
					paint(6400);
					replay.textContent = "Review steps";
					replay.onclick = () => buttons[0].click();
					return;
				}
				const then = performance.now();
				const tick = (now: number) => {
					if (!dialog.open || !scene.isConnected) return;
					paint(now - then);
					if (now - then < 6300) frame = requestAnimationFrame(tick);
				};
				frame = requestAnimationFrame(tick);
			}
			buttons.forEach((button, i) => {
				button.disabled = false;
				button.onclick = () => {
					cancelAnimationFrame(frame);
					paint([2299, 4799, 6400][i]);
				};
			});
			replay.disabled = false;
			replay.onclick = start;
			start();
		})
		.catch(() => {
			if (!dialog.open || !scene.isConnected) return;
			status.textContent =
				"Unable to compare the sample audio. Check your connection or try a browser with AAC support.";
			replay.disabled = false;
			replay.textContent = "Try again";
			replay.onclick = () => {
				close();
				analyze(dialog, load, compare);
			};
		});
}
