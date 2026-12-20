import { gsap } from "gsap";
import { plan, quality } from "../director";
import { repeat } from "./art";
import { host } from "./experiment";
import "./recovery.css";

const rights = [
	[
		"Keep private",
		"Nothing sent.",
		"The guest sees the exact encoded preview on their own phone. Even a strong match cannot authorize an upload.",
		"No access",
		"No access",
	],
	[
		"View only",
		"One excerpt.",
		"The guest sends the approved MP4. After validation, the owner may play it. The app offers no download or editing controls. A viewer could still copy playback.",
		"Playback",
		"Locked",
	],
	[
		"Allow saving",
		"A copy to keep.",
		"Saving allows the host to download the excerpt. Studio still excludes this angle until the guest explicitly permits editing.",
		"Playback + save",
		"Locked",
	],
	[
		"Allow editing",
		"A second camera.",
		"The host can include this video and its sound in a private edit. Studio verifies timing again before letting the angle into the cut.",
		"Playback + save",
		"Eligible",
	],
	[
		"Withdraw",
		"Permission ends.",
		"The hosted copy is removed. The active edit closes on the next permission check. Issued playback links may work for up to 10 seconds. Downloads cannot be recalled.",
		"Revoked",
		"Closed",
	],
];
const glyphs = [
	"M12 6h24v36H12zM20 11h8m-7 26h6M21 19v10l8-5Z",
	"M7 13a17 6 0 1 0 34 0 17 6 0 1 0-34 0l5 24q12 6 24 0l5-24M18 28l4 4 9-9",
	"M4 7h40v28H4zM15 41h18m-9-6v6M18 15v13l12-6Z",
];
export function consent(root: HTMLElement) {
	root.innerHTML = `<div class="intro"><h1>A match is <i>only a suggestion.</i></h1><p>Try each guest choice. Watch what changes on the other side of the invitation.</p></div>
 <div class="lab"><div class="console rights">
 <small>Consent simulator · No uploads</small>
 <div class="options">${rights.map(([name], i) => `<button data-right="${i}">${name}</button>`).join("")}</div>
 <div class="transfers">${glyphs.map((d, i) => `<div><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg>${["Guest phone", "Private S3", "Host"][i]}</div>`).join("")}</div>
 <div class="counts"><div>Full recording<strong>0 B sent</strong></div><div>Host access<strong id="access"></strong></div><div>Recovery Studio<strong id="studio"></strong></div></div></div>
 <aside class="notes" role="status"><h2></h2><p id="permission"></p><p>Signed grants last up to 45 seconds for an upload and 10 seconds for playback. The room lasts 1–24 hours.</p></aside></div>
 <div class="actions"><button data-to="studio" class="primary">Build a cut →</button></div>`;
	const set = (s: string, v: string) => {
		(root.querySelector(s) as HTMLElement).textContent = v;
	};
	const choices = root.querySelectorAll<HTMLButtonElement>("[data-right]");
	const line = root.querySelector(".transfers") as HTMLElement;
	let anim: gsap.core.Tween | undefined;
	function select(i: number) {
		const [, title, body, access, studio] = rights[i];
		choices.forEach((b, j) => {
			b.setAttribute("aria-pressed", String(i === j));
		});
		set("h2", title);
		set("#permission", body);
		set("#access", access);
		set("#studio", studio);
		line.classList.toggle("sent", i > 0 && i < 4);
		anim?.revert();
		if (!document.body.classList.contains("quiet"))
			anim = gsap.from(line.children, {
				y: 10,
				stagger: 0.09,
				duration: 0.35,
				clearProps: "transform",
			});
	}
	choices.forEach((b, i) => {
		b.onclick = () => select(i);
	});
	select(0);
	return () => {
		anim?.kill();
	};
}
export function edit(root: HTMLElement) {
	root.innerHTML = `<div class="intro"><h1>Save the dance. <i>Keep the sound.</i></h1><p>Move the obstruction across the original. The same algorithm that powers Studio will rebuild this eight-second cut.</p></div>
 <div class="lab"><div class="console edit">
 <div class="split mono"><span>Illustrative quality scores · Live planner</span><span>8.00 s</span></div>
 <div class="tracks"><span>A</span><div class="ticks"></div><span>B</span><div class="ticks alt"></div><span>Cut</span><div id="film"></div><span>Mic</span>
 <svg viewBox="0 0 640 60" role="img" aria-label="Continuous original audio">${repeat(
		160,
		(i) => {
			let v = 0;
			for (let n = 0; n < 400; n++)
				v = Math.max(v, Math.abs(host[i * 400 + n]));
			return `<path stroke="#ffa36a" stroke-width="2.6" d="M${2 + i * 4} ${30 - v * 52}v${104 * v}"/>`;
		},
 )}</svg></div>
 <label class="mono" for="blocked">Blocked interval · <output id="window"></output></label>
 <input type="range" min="0" max="11" value="6" step="1" id="blocked">
 <div class="options"><button id="cover" aria-pressed="true">Obstruction</button><button id="other" aria-pressed="true">Guest angle</button></div>
 </div>
 <aside class="notes"><h2 id="result"></h2><p id="cuts" role="status"></p>
 <p>Studio rechecks sync and drift, then scores detail, darkness, exposure and motion about twice a second. Dynamic programming favors continuity, with a 1.5-second minimum shot and a cost for switching.</p>
 <p>One microphone runs through the cut. You can override cameras and sound before exporting locally.</p></aside></div>
 <div class="actions"><button data-to="impact" class="primary">What stays private? →</button></div>`;
	const $ = (s: string) => root.querySelector(s) as HTMLElement;
	const range = $("#blocked") as HTMLInputElement;
	let blocked = true,
		guest = true,
		anim: gsap.core.Tween | undefined;
	function update() {
		const from = Number(range.value);
		const scores = Array.from({ length: 16 }, (_, i) => {
			const dim = blocked && i >= from && i < from + 5;
			const shot = {
				dark: dim ? 0.85 : 0.1,
				exposure: dim ? 0.74 : 0.1,
				detail: dim ? 2 : 11,
				movement: 9,
			};
			return [
				quality(shot, 0.1),
				guest
					? quality({ detail: 10, dark: 0.1, exposure: 0.1, movement: 8 }, 0.1)
					: -Infinity,
			];
		});
		const shots = plan(scores, 3);
		$("#window").textContent = blocked
			? `${from / 2}–${(from + 5) / 2} s`
			: "None";
		range.disabled = !blocked;
		$(".ticks").innerHTML = repeat(
			16,
			(i) => `<b class="${scores[i][0] < 0 ? "loss" : ""}"></b>`,
		);
		$(".alt").innerHTML = repeat(
			16,
			() => `<b class="${guest ? "" : "loss"}"></b>`,
		);
		anim?.kill();
		$("#film").innerHTML = shots
			.map(
				(s) =>
					`<span class="cam${s.camera}" style="flex:${s.to - s.from}">${s.camera ? "B" : "A"}</span>`,
			)
			.join("");
		$("#result").textContent =
			shots.length === 1 ? "Stay on A." : shots.length + " shots, one track.";
		$("#cuts").textContent =
			shots.length === 1
				? guest
					? "The original is clear. A cut would add a needless transition."
					: "The guest angle is unavailable. The original stays in place, even when blocked."
				: shots
						.map(
							(s) =>
								`${s.camera ? "B" : "A"} from ${s.from / 2} to ${s.to / 2} s`,
						)
						.join(" · ");
		if (!document.body.classList.contains("quiet"))
			anim = gsap.from($("#film").children, {
				scaleY: 0.5,
				duration: 0.24,
				stagger: 0.04,
				clearProps: "transform",
			});
	}
	range.oninput = update;
	$("#other").onclick = () => {
		guest = !guest;
		$("#other").setAttribute("aria-pressed", String(guest));
		update();
	};
	$("#cover").onclick = () => {
		blocked = !blocked;
		$("#cover").setAttribute("aria-pressed", String(blocked));
		update();
	};
	update();
	return () => {
		anim?.kill();
	};
}
