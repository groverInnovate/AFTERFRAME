import { sampleLength } from "./sample";
import "./journey.css";

const pulse = "M10 32h5l3-7 4 14 4-24 5 34 5-28 4 17 4-11 4 5h6";
const flow = [
	[
		"Your video",
		"Phone",
		"Choose a video and mark the moment you missed. The original stays on your device.",
		"M19 4h26q4 0 4 4v48q0 4-4 4H19q-4 0-4-4V8q0-4 4-4M27 9h10M27 55h10M26 22v19l15-10Z",
	],
	[
		"Extract audio",
		"8 kHz mono",
		"Your browser decodes the soundtrack and measures 56 frequency bands every 10 milliseconds. These measurements describe how the sound changes.",
		pulse,
	],
	[
		"Send a request",
		"AWS Mumbai",
		"If you invite a guest, API Gateway passes the sound pattern to Lambda. DynamoDB in Mumbai holds the request and its expiry. This demo stays local.",
		"M16 48C0 48 0 26 14 25C16 5 44 4 48 23C63 23 66 48 50 48ZM32 54V25m-9 9 9-9 9 9",
	],
	[
		"Match locally",
		"Guest phone",
		"Your guest picks recordings. Their browser slides the sound patterns past each other to find a consistent time offset. They review the match.",
		pulse,
	],
	[
		"Approve a clip",
		"Private S3",
		"The guest previews the excerpt and decides whether to share it. Only an approved clip goes to private S3 through a short-lived upload link.",
		"M10 15C10 3 54 3 54 15S10 27 10 15L15 50Q32 62 49 50L54 15M23 37l6 6 12-13",
	],
	[
		"See it again",
		"Your device",
		"A time-limited link retrieves the clip. Switch pictures while keeping the original sound. Save a cut only when the guest allows it.",
		"M7 12h50v38H7ZM7 20h50M7 42h50M16 12v8m11-8v8m11-8v8m10-8v8M16 42v8m11-8v8m11-8v8m10-8v8M28 25v12l10-6Z",
	],
];
export function architecture(dialog: HTMLDialogElement, lab: () => void) {
	dialog.innerHTML = `<div class=labtop><em>Technical view · Architecture</em><button id=closeLab aria-label="Close technical view">×</button></div>
<h2 id=labTitle>Follow the sound.</h2>
<div class=blueprint>${flow.map(([title, tag, , d], i) => `<button class=node><svg aria-hidden=true viewBox="0 0 64 64"><path d="${d}" ${i === 3 ? 'transform="translate(0 -9)"' : ""}/>${i === 3 ? `<path class=echo d="${d}" transform="translate(0 10)"/>` : ""}</svg><strong>${title}</strong><small>${tag}</small></button>`).join("")}</div>
<div class=caption aria-live=polite aria-atomic=true><output></output><div><div class=route></div><p></p></div></div>
<div class=labActions><button id=advance>Pause</button><button id=signal class=primary>Compare waveforms</button></div>`;
	const routes = [
		["Your phone", "Video", `${sampleLength} s selection`],
		["Soundtrack", "FFT", "56 bands"],
		["API Gateway", "Lambda", "DynamoDB"],
		["Guest audio", "Compare", "Time offset"],
		["Consent", "Signed upload", "S3"],
		["Private clip", "Align", "Playback"],
	];
	const nodes = Array.from(dialog.querySelectorAll<HTMLButtonElement>(".node"));
	const field = <T extends HTMLElement>(selector: string) => {
		const element = dialog.querySelector<T>(selector);
		if (!element) throw Error("Missing diagram control");
		return element;
	};
	const advance = field("#advance");
	const map = field(".blueprint");
	const packet = document.createElement("div");
	packet.className = "packet";
	packet.setAttribute("aria-hidden", "true");
	map.append(packet);
	let motion: Animation | undefined;
	function transfer() {
		motion?.cancel();
		packet.hidden = true;
		if (manual || i === nodes.length - 1) return;
		const rect = map.getBoundingClientRect();
		function center(index: number) {
			const box =
				nodes[index].querySelector("svg")?.getBoundingClientRect() ?? rect;
			return {
				x: box.x + box.width / 2 - rect.x,
				y: box.y + box.height / 2 - rect.y,
			};
		}
		const a = center(i),
			b = center(i + 1);
		const points = [0, 0.2, 0.5, 0.8, 1].map((t, k) => ({
			transform: `translate(${a.x + (b.x - a.x) * t}px,${a.y + (b.y - a.y) * t}px) scale(${k === 2 ? 1.4 : 1})`,
			opacity: k === 0 || k === 4 ? 0 : 1,
		}));
		packet.hidden = false;
		motion = packet.animate(points, {
			duration: 1450,
			iterations: 3,
			delay: 420,
			easing: "ease-in-out",
		});
	}
	let i = 0,
		timer = 0;
	const manual = matchMedia("(prefers-reduced-motion: reduce)").matches;
	function stop() {
		window.clearTimeout(timer);
		timer = 0;
		motion?.pause();
		map.classList.add("paused");
		advance.textContent = manual ? "Next step" : i === 5 ? "Replay" : "Resume";
	}
	function draw() {
		transfer();
		nodes.forEach((n, j) => {
			n.setAttribute("aria-pressed", String(i === j));
			n.classList.toggle("passed", i > j);
		});
		field("output").textContent = `0${i + 1} / 06`;
		field(".route").replaceChildren(
			...routes[i].map((part, k) => {
				const chip = document.createElement("b");
				chip.textContent = part;
				chip.style.animationDelay = k * 0.38 + "s";
				return chip;
			}),
		);
		field("p").textContent = flow[i][2];
	}
	function run() {
		map.classList.remove("paused");
		draw();
		if (manual) return stop();
		if (i === 5) {
			timer = 0;
			advance.textContent = "Replay";
			return;
		}
		advance.textContent = "Pause";
		timer = window.setTimeout(() => {
			i++;
			run();
		}, 4900);
	}
	nodes.forEach((n, j) => {
		n.onclick = () => {
			i = j;
			stop();
			draw();
			map.classList.remove("paused");
		};
	});
	advance.onclick = () => {
		if (timer) return stop();
		if (manual || i === 5) i = (i + 1) % 6;
		run();
	};
	field("#closeLab").onclick = () => dialog.close();
	field("#signal").onclick = () => {
		stop();
		observer.disconnect();
		motion?.cancel();
		lab();
		field("#closeLab").focus();
	};
	const observer = new ResizeObserver(() => {
		if (timer) transfer();
	});
	observer.observe(map);
	dialog.addEventListener(
		"close",
		() => {
			stop();
			observer.disconnect();
			motion?.cancel();
		},
		{ once: true },
	);
	dialog.showModal();
	run();
}
