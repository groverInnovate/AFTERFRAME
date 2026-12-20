// Only the opt-in loopback server serves the private review files.
export const concert =
	typeof document !== "undefined" &&
	location.hostname === "127.0.0.1" &&
	!!document.querySelector('meta[name="local-concert"]');
export const sampleName = concert ? "Harry Styles · Live" : "Garba · Mehsana";
export const sampleFile = (view: string) =>
	`/${concert ? "concert" : "garba"}-${view}.mp4`;
export const sampleStart = concert ? 0.4 : 1;
export const sampleLength = concert ? 6 : 8;
export const sampleFocus = concert ? 2.76 : 4.6;
export const sampleQuery = (pcm: Float32Array) =>
	pcm.slice(
		Math.round(sampleStart * 8000),
		Math.round((sampleStart + sampleLength) * 8000),
	);
// The preview uses the measured offset. The full player re-matches on every run.
export function sampleTimes(seconds: number) {
	const house = Math.min(10, Math.max(0, seconds));
	return [house, concert ? Math.max(0, house - 0.01) : house + 1.25] as const;
}

export function samplePreview(section: HTMLElement) {
	const videos = section.querySelectorAll("video");
	const split = section.querySelector<HTMLInputElement>("#split");
	const scrub = section.querySelector<HTMLInputElement>("#scrub");
	const output = section.querySelector("output");
	if (!split || !scrub || !output) throw Error("Missing sample controls");
	const reveal = () => {
		section.style.setProperty("--split", `${split.value}%`);
		split.setAttribute(
			"aria-valuetext",
			`${split.value}% original, ${100 - Number(split.value)}% stage`,
		);
	};
	const seek = () => {
		const times = sampleTimes(Number(scrub.value));
		videos.forEach((v, i) => {
			v.currentTime = times[i];
		});
		output.textContent = `${times[0].toFixed(2)} s`;
	};
	split.oninput = reveal;
	scrub.oninput = seek;
	reveal();
	videos.forEach((v) => {
		v.onloadedmetadata = seek;
		v.onerror = () => {
			const caption = section.querySelector("figcaption");
			if (caption)
				caption.textContent =
					"Sample unavailable. You can still choose a file.";
		};
	});
}

export const credit = concert
	? `<div class="film-credit">Harry Styles · Two audience recordings from <a target="_blank" rel="noreferrer" href="https://shiranaziz.github.io/crowdsourced_audio_enhancement/">Interspeech example III</a>.<br>Private demo · The recordings were already trimmed to the same passage. AFTERFRAME checks their timing and chooses the cut on this device.</div>`
	: `<div class="film-credit">Garba in Mehsana · <a href="https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv" target="_blank" rel="noopener noreferrer">Nizil Shah</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a><br>One real recording, trimmed and filtered. The blocked view and time difference are simulated.</div>`;
