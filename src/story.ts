import { analyze } from "./analysisView";
import { architecture } from "./architecture";
import { fingerprints } from "./fingerprints";
import { read } from "./media";
import { graphic, mountReel } from "./reel";
import {
	concert,
	credit,
	sampleFile,
	sampleFocus,
	sampleLength,
	sampleName,
	sampleTimes,
} from "./sample";

const arrow = graphic("M4 12h16m-7-7 7 7-7 7");
const play = graphic("M6 4v16l13-8Z");
const wave = graphic("M2 10v4m4-7v10m4-15v20m4-17v14m4-11v8m4-6v4");
const compare = graphic("m9 7-5 5 5 5m6-10 5 5-5 5");
const other =
	typeof document !== "undefined" &&
	document.querySelector('meta[name="local-concert"]');
export const story = `
<div class="cinema">
<nav aria-label="Explore"><button id=explain>How it works</button><button id=tech>${wave} Technical view</button><button id=privacy>Privacy</button><button class=rush id=start>Open Studio ${graphic("M5 19 19 5M6 5h13v13")}</button></nav>
<div class=intro><h1>Your camera missed it. <i>Your sound didn’t.</i></h1>
<p>Use the sound you captured to find the same moment in another recording.</p></div>
<section class="sample" aria-label="Interactive recovery comparison">
<figure>
<video muted playsinline preload=auto src="${sampleFile("house")}#t=${sampleFocus}" aria-label="Your recording"></video>
<video muted playsinline preload=auto src="${sampleFile("stage")}#t=${sampleTimes(sampleFocus)[1]}" aria-label="Second recording"></video>
<div class=divider aria-hidden=true>${compare}</div>
<input id=split type=range min=0 max=100 value=46 aria-label="Compare camera views">
<button id=original aria-keyshortcuts="1">Original</button><button id=clear aria-keyshortcuts="2">Recovered</button>
<span class=reveal aria-hidden=true>You kept the sound.</span><figcaption hidden></figcaption>
</figure>
<div class=transport>
<button id=listen aria-keyshortcuts="Space" aria-label="Play sample audio">${play}</button>
<button id=mute aria-label="Turn on sound"></button>
<div class=soundline><canvas height=96 width=1440 aria-hidden=true></canvas><canvas height=96 width=1440 aria-hidden=true></canvas><input type=range id=position aria-label="Moment time" min=0 max=${sampleLength} step=.01 value=0></div>
<time></time><button id=speed aria-label="Playback speed">1×</button>
<button id=full aria-label="Fullscreen">${graphic("M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5")}</button>
</div></section>
<div class="reelMeta"><button id=resetFrame>${compare} Drag to compare</button>
<div class=beats><button id=replayStory>${graphic("M3 5v6h6M3 11a9 9 0 1 1 2 7")} Replay</button><button id=audioSource>Audio · Original</button></div>
<button id=demo>Try the demo ${arrow}</button></div>
<div class=cue><button class=more id=learn>How it works ${arrow}</button><em>01 / The moment</em><strong>${sampleName}</strong><span>${sampleLength}-second ${concert ? "concert " : ""}demo · ${concert ? "Two audience recordings" : "Simulated obstruction"}</span>
${other ? `<button id=swap>Switch to ${concert ? "Garba" : "the concert"} ${arrow}</button>` : ""}</div>
</div>
<div class=night id=story>
<div class=chapter>
<div><em>02 &nbsp; / &nbsp; The sound</em><h2 tabindex=-1>Two cameras.<br><i>One beat.</i></h2>
<p>Listen for a sound both phones heard. AFTERFRAME compares how it changes across 56 frequency bands, ten milliseconds at a time.</p>
<button class=rush id=sync>${wave} Synchronize recordings</button>
<button id=inspect>Explore the architecture ${arrow}</button></div>
<div class=signalDesk>
<div class=linked hidden><canvas width=384 height=216 aria-label="Original angle"></canvas><canvas width=384 height=216 aria-label="Second angle"></canvas></div>
<div class=linkedTools hidden><button id=linkedPlay>Play both</button><button id=linkedSound>Turn on sound</button><button id=linkedSource>Audio · Original</button></div>
<div class=prints>${["Original", "Second camera"].map((title, i) => `<div class=print><div><strong>${title}</strong><output>${i ? "Waiting for match" : "Reference"}</output></div><canvas width=1400 height=170 aria-label="${title} waveform"></canvas></div>`).join("")}</div>
<p id=syncState role=status>Synchronize to see where the recordings line up.</p>
<details id=report><summary>How was this matched?</summary><dl><dt>Run the match to see your measurements.</dt></dl><button id=scope>Inspect alignment ${arrow}</button></details>
</div></div>
<div class=interlude><div><em>04 &nbsp; / &nbsp; The recovery</em><h2>You kept the sound.<br><i>See what it found.</i></h2></div>
<div><button id=switchViews>Compare both cameras ${arrow}</button><button id=recoverSample class=rush>Open the recovered film ${arrow}</button></div></div>
${credit}
</div>
<div class=memory><div><em>05 &nbsp; / &nbsp; The memory · A winter sangeet</em><h2>Dadaji <i>danced.</i></h2><p>The one time he got up to dance, someone stepped in front of your phone. Your cousin got the shot. Keep the cheers you recorded and see him dance again.</p>
<button id=begin class=rush>Recover a moment ${arrow}</button></div></div>
<div class=endcap><strong>AFTERFRAME</strong><button id=footPrivacy>Privacy</button><button id=device>Test this device with sample footage</button></div>
<dialog id=lab aria-labelledby=labTitle></dialog>
<dialog id=project aria-labelledby=projectTitle>
<div class=labtop><em>Recovery Studio</em><button class=cancel aria-label="Close studio">×</button></div>
<h2 id=projectTitle>What did you miss?</h2>
<label class="pick drop">${graphic("M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6")}<strong>Choose a recording</strong>or drop your video or audio here<input id=host type=file accept="video/*,audio/*"></label>
<p>3 seconds to 5 minutes · MP4 with AAC works best. Your original stays on this device.</p>
<button id=projectDemo>Explore ${sampleName} ${arrow}</button>
</dialog>
<dialog id=trust aria-labelledby=privacyTitle><div class=labtop><em>Privacy</em><button class=cancel aria-label="Close privacy">×</button></div><h2 id=privacyTitle>You choose what travels.</h2>
<h3>On your device</h3><p>Originals, other recordings and local comparisons stay here. This sample runs without a guest request.</p>
<h3>When you invite someone</h3><p>The request shares a sound fingerprint, duration, display name and event alias. A fingerprint can reveal recognizable audio. Anyone with the link can see the request.</p>
<h3>Only with permission</h3><p>Guests preview the excerpt before sharing. They decide separately about saving and editing. Withdrawal removes the hosted copy. Downloads already saved remain.</p>
<button id=trustStart class=rush>Open Studio ${arrow}</button></dialog>`;

export function mountStory(root: HTMLElement, note: (v: string) => void) {
	const get = <T extends HTMLElement = HTMLButtonElement>(s: string) =>
		root.querySelector<T>(s) as T;
	const dialog = get<HTMLDialogElement>("#lab"),
		project = get<HTMLDialogElement>("#project"),
		trust = get<HTMLDialogElement>("#trust");
	const cache = new Map<string, Promise<Float32Array>>();
	function load(name: string) {
		const old = cache.get(name);
		if (old) return old;
		const request = fetch(sampleFile(name))
			.then(async (res) => {
				if (!res.ok) throw Error();
				return (await read(await res.blob())).pcm;
			})
			.catch((e) => {
				cache.delete(name);
				throw e;
			});
		cache.set(name, request);
		return request;
	}
	const both = () => Promise.all([load("house"), load("stage")]);
	const reel = mountReel(root, note);
	const stopPrints = fingerprints(root, both, reel);
	const pause = () => reel.pause();
	function seeSignal() {
		pause();
		analyze(dialog, both, () => get("#demo").click());
	}
	get("#tech").onclick = get("#inspect").onclick = () => {
		pause();
		architecture(dialog, seeSignal);
	};
	get("#scope").onclick = seeSignal;
	get("#learn").onclick = get("#explain").onclick = () => {
		pause();
		get("#story h2").focus({ preventScroll: true });
		get("#story").scrollIntoView({
			behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
				? "instant"
				: "smooth",
		});
	};
	get("#start").onclick =
		get("#begin").onclick =
		get("#trustStart").onclick =
			() => {
				pause();
				trust.close();
				project.showModal();
			};
	get("#privacy").onclick = get("#footPrivacy").onclick = () => {
		pause();
		trust.showModal();
	};
	for (const d of [project, trust]) {
		(d.querySelector(".cancel") as HTMLButtonElement).onclick = () => d.close();
	}
	get("#projectDemo").onclick = () => {
		project.close();
		get("#demo").click();
	};
	get("#switchViews").onclick = () => get("#demo").click();
	for (const id of ["#demo", "#recoverSample"])
		get(id).addEventListener("click", pause);
	const host = get<HTMLInputElement>("#host"),
		drop = get(".drop");
	host.addEventListener("change", () => {
		pause();
		project.close();
	});
	drop.ondragover = (e) => {
		e.preventDefault();
		drop.classList.add("over");
	};
	drop.ondragleave = () => drop.classList.remove("over");
	drop.ondrop = (e) => {
		e.preventDefault();
		drop.classList.remove("over");
		if (e.dataTransfer?.files.length) {
			host.files = e.dataTransfer.files;
			host.dispatchEvent(new Event("change"));
		}
	};
	if (other)
		get("#swap").onclick = () => {
			location.hash = concert ? "festival" : "";
			location.reload();
		};
	return () => {
		reel.destroy();
		stopPrints();
		for (const d of [project, trust, dialog]) d.close();
	};
}
