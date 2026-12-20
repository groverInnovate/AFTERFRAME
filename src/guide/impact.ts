import { repeat } from "./art";
export function impact(root: HTMLElement) {
	root.innerHTML = `<div class="intro"><h1>Find it <i>before</i> you send it.</h1>
 <p>One minute per video. One eight-second match.</p></div>
 <div class="lab"><div class="console">
 <div class="split"><label for="count">Recordings on the guest’s phone</label><output class="mono hot" id="n"></output></div>
 <input type="range" min="1" max="10" value="4" id="count">
 <div id="reels" aria-hidden="true"></div>
 <div class="split mono"><span>0 s</span><span class="cool">8 s approved</span><span>60 s</span></div>
 </div><aside class="notes"><small>Illustrative comparison · video time</small><h2 id="savings" aria-live="polite"></h2>
 <p id="total"></p>
</aside></div>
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
		el("#total").textContent = `The guest shares 8 of ${n * 60} seconds.`;
	}
	slider.oninput = update;
	update();
}
