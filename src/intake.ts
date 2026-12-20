import { peaks } from "./peaks";
import "./intake.css";

const icon = (d: string) =>
	`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const wave = Array.from({ length: 113 }, (_, n) => {
	const x = n - 56;
	const envelope =
		0.16 +
		0.79 * Math.exp(-((Math.abs(x) - 14) ** 2) / 134) +
		0.24 * Math.exp(-((Math.abs(x) - 38) ** 2) / 50);
	return `<b style="--amplitude:${Math.max(3, 100 * envelope * (0.48 + 0.32 * Math.cos(x * 0.82) + 0.2 * Math.cos(x * 2.5)))}%;--delay:${-Math.abs(x) * 0.071}s"></b>`;
}).join("");
const lock = icon("M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3");
export const landing = `<div class=intake>
<h1>Find another <i>angle.</i></h1>
<p>Choose the video where you missed the shot. We’ll use its sound to find the same moment in another recording.</p>
<label class="loadZone pick">
<div class=pulseArt aria-hidden=true>${wave}<div class=frameIcon>${icon("M7 4H3v5M17 4h4v5M3 15v5h4m14-5v5h-4M10 8l6 4-6 4z")}</div></div>
<strong>${icon("M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6")}Choose a video</strong>
<div class=dragHint>or drop your recording here</div>
<input id=host type=file accept="video/*,audio/*">
</label>
<div class=limits>3 seconds to 5 minutes &nbsp;·&nbsp; Include the original sound</div>
<div class=how><div>${lock} Your recording stays on this device</div>
<button type=button id=device>Check this device</button><details><summary>Quick guide</summary><ol><li>Mark 3–15 seconds of sound around the moment.</li><li>Invite a guest or check your own videos. An invitation shares a sound fingerprint, your display name and event details.</li><li>Guests choose what to share. If they allow editing, Studio builds a cut you can adjust and save.</li></ol></details></div>
</div>`;
export function wireDrop(input: HTMLInputElement) {
	const zone = input.closest("label");
	if (!zone) return;
	zone.ondragover = (e) => {
		e.preventDefault();
		zone.classList.add("over");
	};
	zone.ondragleave = () => zone.classList.remove("over");
	zone.ondrop = (e) => {
		e.preventDefault();
		zone.classList.remove("over");
		const files = e.dataTransfer?.files;
		if (!files?.length) return;
		if (files.length !== 1) {
			const status = document.querySelector("footer");
			if (status)
				status.textContent =
					"Choose one original. You can compare more recordings in the next step.";
			return;
		}
		input.files = files;
		input.dispatchEvent(new Event("change"));
	};
}
export const progressPanel = (title: string) =>
	`<div class=processing><em>On this device</em><h1>${title}</h1><div class=scopeWindow><div class=pulseArt aria-hidden=true>${wave}</div><canvas width=1400 height=240 aria-hidden=true></canvas></div><progress aria-label="Audio processing"></progress><div role=status>Opening the file…</div><button id=cancel>Cancel</button></div>`;
export function animateRead(root: HTMLElement) {
	const panel = root.querySelector(".processing") as HTMLElement;
	const plot = panel.querySelector("canvas") as HTMLCanvasElement;
	const status = panel.querySelector("[role=status]") as HTMLElement;
	const bar = panel.querySelector("progress") as HTMLProgressElement;
	let frame = 0;
	function update(data: Float32Array, ratio: number) {
		if (!panel.isConnected) return;
		bar.value = ratio;
		status.textContent = `Extracting sound · ${Math.floor(ratio * 100)}%`;
		if (frame) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			panel.classList.add("measured");
			peaks(plot, data, "#ffa36b");
		});
	}
	return {
		update,
		finish(data: Float32Array) {
			update(data, 1);
			status.textContent = "Sound ready · Preparing the timeline";
			panel.classList.add("ready");
		},
		dispose() {
			cancelAnimationFrame(frame);
		},
	};
}
