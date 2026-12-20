import { gsap } from "gsap";
import { plan, quality, type Shot } from "../director";
import { comparison, repeat } from "./art";
import { host, rate } from "./experiment";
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
	root.innerHTML = `<div class="intro"><h1>The guest <i>decides.</i></h1></div>
 <div class="lab"><div class="console rights">
 <small>Consent simulator · No uploads</small>
 <div class="options">${rights.map(([name], i) => `<button data-right="${i}">${name}</button>`).join("")}</div>
 <div class="transfers">${glyphs.map((d, i) => `<div><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg>${["Guest phone", "Private S3", "Host"][i]}</div>`).join("")}</div>
 <div class="counts"><div>Full recording<strong>0 B sent</strong></div><div>Host access<strong id="access"></strong></div><div>Recovery Studio<strong id="studio"></strong></div></div></div>
 <aside class="notes" role="status"><h2></h2><p id="permission"></p><p>Upload grant ≤ 45 s · Playback grant ≤ 10 s</p></aside></div>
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
	root.innerHTML = `<div class="intro"><h1>Change the angle. <i>Keep the sound.</i></h1></div>
 <div class="cutDemo"><div class="monitor">${comparison()}
 <div class="labels mono"><span class="hot">Original</span><span id="cutName" class="cool">Edit · Guest</span></div></div>
 <div class="edit">
 <div class="split"><small>Simulated footage</small><button class="primary" id="playCut">Play 8 s</button></div>
 <div class="tracks"><span class="hot">A</span><div class="ticks"></div><span class="cool">B</span><div class="ticks alt"></div><span>Cut</span><div id="film"></div><span>Mic</span><div id="head" aria-hidden="true"></div>
 <svg viewBox="0 0 640 60" role="img" aria-label="Continuous original audio">${repeat(
		160,
		(i) => {
			let v = 0;
			for (let n = 0; n < 400; n++)
				v = Math.max(v, Math.abs(host[i * 400 + n]));
			return `<path stroke="#ffa36a" stroke-width="2.6" d="M${2 + i * 4} ${30 - v * 52}v${104 * v}"/>`;
		},
 )}</svg></div>
 <label class="mono" for="blocked">Obstruction · <output id="window"></output></label>
 <input type="range" min="0" max="11" value="6" step="1" id="blocked">
 <div class="options"><button id="cover" aria-pressed="true">Blocked view</button><button id="other" aria-pressed="true">Guest angle</button></div>
 </div>
 <span id="cuts" role="status"></span></div>
 <div class="options"><button data-to="impact" class="under">What stays private? ↗</button><button data-to="story" class="under">Replay tour ↺</button></div>`;
	const $ = (s: string) => root.querySelector(s) as HTMLElement;
	const range = $("#blocked") as HTMLInputElement;
	let blocked = true,
		guest = true,
		anim: gsap.core.Tween | undefined;
	let shots: Shot[] = [];
	let ctx: AudioContext | undefined,
		source: AudioBufferSourceNode | undefined,
		raf = 0;
	const preview = $("#selected"),
		head = $("#head"),
		obstacle = $(".obstacle"),
		play = $("#playCut") as HTMLButtonElement;
	function paint(time: number) {
		const tick = Math.min(15, Math.floor(time * 2));
		const second =
			shots.find((s) => s.from <= tick && tick < s.to)?.camera === 1;
		const hidden = blocked && tick >= +range.value && tick < +range.value + 5;
		obstacle.style.visibility = hidden ? "visible" : "hidden";
		preview.setAttribute("href", second ? "#angle-b" : "#angle-a");
		$("#cutName").textContent = second ? "Edit · Guest" : "Edit · Original";
		$("#cutName").className = second ? "cool" : "hot";
		head.style.left = time * 12.5 + "%";
		if (!document.body.classList.contains("quiet")) {
			for (const dancer of root.querySelectorAll(".dancers")) {
				const b = dancer.parentElement?.id === "angle-b";
				dancer.setAttribute(
					"transform",
					`translate(${b ? -2 : 11} ${-3 * Math.abs(Math.sin(6 * time))}) rotate(${4 * Math.sin(time * 6)} 78 232)`,
				);
			}
		}
	}
	function still() {
		paint((+range.value + 2.5) / 2);
	}
	function stop() {
		cancelAnimationFrame(raf);
		if (source) {
			source.onended = null;
			source.stop();
			source = undefined;
		}
		play.textContent = "Play 8 s";
		still();
	}
	play.onclick = async () => {
		if (source) {
			stop();
			return;
		}
		play.disabled = true;
		try {
			ctx ??= new AudioContext();
			await ctx.resume();
			if (!root.isConnected) return;
			const audio = ctx.createBuffer(1, host.length, rate);
			audio.getChannelData(0).set(host);
			source = ctx.createBufferSource();
			source.buffer = audio;
			source.connect(ctx.destination);
			source.onended = stop;
			const start = ctx.currentTime;
			source.start(start);
			play.textContent = "Stop";
			function loop() {
				if (!ctx || !source) return;
				paint(Math.min(8, ctx.currentTime - start));
				raf = requestAnimationFrame(loop);
			}
			loop();
		} catch {
			stop();
			play.textContent = "Retry audio";
		} finally {
			play.disabled = false;
		}
	};
	root.addEventListener("motionchange", stop);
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
		shots = plan(scores, 3);
		if (!source) still();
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
		$("#cuts").textContent =
			shots.length === 1
				? guest
					? "Original clear."
					: "Guest unavailable. Staying on the original."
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
		stop();
		void ctx?.close();
		anim?.kill();
	};
}
