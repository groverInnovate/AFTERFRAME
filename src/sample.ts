// Only the opt-in loopback server serves the private review files.
export const concert =
	typeof document !== "undefined" &&
	location.hostname === "127.0.0.1" &&
	location.hash !== "#festival" &&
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

export const credit = concert
	? `<div class="film-credit">Harry Styles · Two audience recordings from <a target="_blank" rel="noreferrer" href="https://shiranaziz.github.io/crowdsourced_audio_enhancement/">Interspeech example III</a>.<br>Private demo · The recordings were already trimmed to the same passage. AFTERFRAME checks their timing and chooses the cut on this device.</div>`
	: `<div class="film-credit">Garba in Mehsana · <a href="https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv" target="_blank" rel="noopener noreferrer">Nizil Shah</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a><br>One real recording, trimmed and filtered. The blocked view and time difference are simulated.</div>`;
