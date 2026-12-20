import { repeat } from "./art";
export function impact(root: HTMLElement) {
	root.innerHTML = `<div class="intro"><h1>Find it <i>before</i> you send it.</h1>
 <p>Imagine asking a guest for Grandpa’s dance. They have several one-minute videos and only one catches the moment.</p></div>
 <div class="lab"><div class="console">
 <div class="split"><label for="count">Recordings on the guest’s phone</label><output class="mono hot" id="n"></output></div>
 <input type="range" min="1" max="10" value="4" id="count">
 <div id="reels" aria-hidden="true"></div>
 <div class="split mono"><span>0 s</span><span class="cool">8 s approved</span><span>60 s</span></div>
 </div><aside class="notes"><small>Illustrative comparison · video time</small><h2 id="savings" aria-live="polite"></h2>
 <p id="total"></p>
 <p>The sound pattern goes to the footage. Each guest searches locally. AWS coordinates consent and delivers the chosen excerpt. Studio rechecks timing before suggesting a cut.</p>
 <p>No shared clock, public album or face search. You decide which camera tells the story.</p></aside></div>
 <div class="actions"><button data-to="story">Replay tour</button><a href="/" class="cta">Open AFTERFRAME ↗</a></div>`;
	const slider = root.querySelector("input") as HTMLInputElement;
	const el = (s: string) => root.querySelector(s) as HTMLElement;
	function update() {
		const n = Number(slider.value);
		el("#n").textContent = n + (n === 1 ? " recording" : " recordings");
		el("#reels").innerHTML = repeat(
			n,
			(i) =>
				`<div><span>${String(i + 1).padStart(2, "0")}</span><div>${i === Math.floor(n * 0.5) ? "<b></b>" : ""}</div></div>`,
		);
		el("#savings").textContent = `${n * 60 - 8} seconds stay private.`;
		el("#total").textContent =
			`Of ${n * 60} seconds recorded, just 8 seconds of video are uploaded in this example. The rest stay on the guest’s phone.`;
	}
	slider.oninput = update;
	update();
}
