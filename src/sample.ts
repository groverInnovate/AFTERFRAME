// The stage fixture starts 1.25 seconds before the house camera.
export function sampleTimes(seconds: number) {
	const house = Math.min(10, Math.max(0, seconds));
	return [house, house + 1.25] as const;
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

export const credit = `<div class="film-credit">Garba in Mehsana · <a href="https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv" target="_blank" rel="noopener noreferrer">Nizil Shah</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a><br>One real recording, trimmed and filtered. The blocked view and time difference are simulated.</div>`;
