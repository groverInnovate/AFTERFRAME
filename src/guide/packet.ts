import { gsap } from "gsap";

// Each leg follows its drawn SVG path, including bends on narrow screens.
// A second packet depicts the separate S3 transfer after the signed grant.
const sequences = [
	[0, 2, 3, 4],
	[1, 2, 3, 4],
	[1, 2, 3, 4, 5],
	[6, 7, 4],
	[0, 2, 3, 4, 8],
	[9, 10, 11],
];
export function packet(box: HTMLElement) {
	let timeline: gsap.core.Timeline | undefined;
	function clear() {
		timeline?.kill();
		box.querySelector(".parcel")?.remove();
		for (const b of box.querySelectorAll<HTMLElement>(".service"))
			b.style.removeProperty("filter");
	}
	function send(stage: number) {
		clear();
		if (document.body.classList.contains("quiet")) return;
		const svg = box.querySelector("svg");
		if (!svg) return;
		const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
		g.setAttribute("class", "parcel");
		g.innerHTML =
			'<circle r="11" opacity=".22"/><circle r="6"/><circle r="2.3" fill="#fff"/>';
		svg.append(g);
		timeline = gsap
			.timeline({ delay: 0.4, onComplete: () => g.remove() })
			.timeScale(1.45);
		for (const leg of sequences[stage]) {
			const line = box.querySelector(
				`[data-wire="${leg}"] path`,
			) as SVGPathElement;
			const distance = line.getTotalLength(),
				state = { at: 0 };
			const media = leg === 5 || leg === 8;
			timeline.to(state, {
				at: distance,
				duration: media ? 1.28 : 0.58,
				ease: "sine.inOut",
				onStart() {
					g.setAttribute("fill", media ? "#70f0dc" : "#ff9c4d");
				},
				onUpdate() {
					const p = line.getPointAtLength(state.at);
					g.setAttribute("transform", `translate(${p.x} ${p.y})`);
				},
			});
			const destination = [1, 1, 2, 3, 4, 6, 7, 6, 0, 8, 4, 6][leg];
			timeline.fromTo(
				box.querySelector(`[data-node="${destination}"]`),
				{ filter: "brightness(1.6)" },
				{
					filter: "brightness(1)",
					duration: 0.32,
					immediateRender: false,
					clearProps: "filter",
				},
				"-=0.1",
			);
		}
	}
	return { send, clear };
}
