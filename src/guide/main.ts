import { gsap } from "gsap";
import { opening } from "./art";
import { impact } from "./impact";
import { consent, edit } from "./recovery";
import { signalLab } from "./signalLab";
import { systemMap } from "./systemMap";
import "./guide.css";

const chapters = [
	["story", "The moment"],
	["signal", "Fingerprint"],
	["match", "Match"],
	["aws", "AWS map"],
	["consent", "Consent"],
	["studio", "Studio"],
	["impact", "Impact"],
];
const get = (sel: string) => document.querySelector(sel) as HTMLButtonElement;
const stage = get("#stage"),
	rail = get("nav"),
	toggle = get("#motion"),
	full = get("#full");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let quiet = reduced.matches;
let index = -1;
let active: gsap.Context | undefined;
let exit: (() => void) | undefined;
rail.innerHTML = chapters
	.map(
		([id, label], i) =>
			`<button data-to="${id}" aria-label="${i + 1}. ${label}"><small>0${i + 1}</small><span>${label}</span></button>`,
	)
	.join("");
const show = (n: number, force = false) => {
	if (n < 0 || n >= chapters.length || (!force && n === index)) return;
	const dir = n < index ? -1 : 1;
	exit?.();
	active?.revert();
	index = n;
	const [id, title] = chapters[n];
	document.title = title + " · How AFTERFRAME works";
	document.body.dataset.chapter = id;
	for (const [i, button] of Array.from(rail.children).entries()) {
		if (i === n) button.setAttribute("aria-current", "step");
		else button.removeAttribute("aria-current");
	}
	get("#prev").disabled = n === 0;
	get("#next").disabled = n === chapters.length - 1;
	stage.innerHTML = "<article></article>";
	const scene = get("article");
	active = gsap.context(() => {
		exit = undefined;
		if (n === 0) {
			scene.innerHTML = `<div class="intro"><h1>Two phones. <i>One moment.</i></h1>
 <p>Someone steps in front of Grandpa’s dance. Your cousin has a clear view. How do you find those exact eight seconds?</p></div>
 ${opening()}
 <div class="actions"><button class="primary" data-to="signal">Follow the sound <b>→</b></button><button data-to="aws">Explore the architecture</button></div>`;
			if (!quiet) {
				gsap.to(".dial", {
					rotation: 360,
					svgOrigin: "600 180",
					ease: "none",
					duration: 100,
					repeat: -1,
				});
				gsap.fromTo(
					".beat",
					{ scaleY: 0.38, transformOrigin: "50% 50%" },
					{
						scaleY: 1.15,
						duration: 1.25,
						stagger: { each: 0.014, repeat: -1, yoyo: true },
						ease: "sine.inOut",
					},
				);
				gsap.to(".strand", {
					y: (i) => 6 * Math.sin(i * 0.6),
					duration: 2.2,
					ease: "sine.inOut",
					repeat: -1,
					yoyo: true,
				});
				gsap.to(".bulb", {
					opacity: 0.5,
					stagger: { each: 0.03, repeat: -1, yoyo: true },
					duration: 1,
				});
				gsap.from(".obstacle", {
					x: -92,
					duration: 1.45,
					delay: 0.38,
					ease: "power2.inOut",
				});
			}
		} else if (n < 3) exit = signalLab(scene, n === 2);
		else if (n === 3) exit = systemMap(scene);
		else if (n === 4) exit = consent(scene);
		else if (n === 5) exit = edit(scene);
		else impact(scene);
		if (!quiet)
			gsap.from(scene.children, {
				y: dir * 15,
				opacity: 0,
				stagger: 0.045,
				duration: 0.43,
				ease: "power2.out",
				clearProps: "opacity,transform",
			});
	}, scene);
	history.replaceState(null, "", "#" + id);
	window.scrollTo({ top: 0, behavior: "instant" });
	stage.focus({ preventScroll: true });
};
const readHash = () =>
	show(
		Math.max(
			0,
			chapters.findIndex(([id]) => id === location.hash.slice(1)),
		),
	);
document.addEventListener("click", (e) => {
	const id = (e.target as Element).closest<HTMLElement>("[data-to]")?.dataset
		.to;
	if (id) show(chapters.findIndex(([key]) => key === id));
});
get("#prev").onclick = () => show(index - 1);
get("#next").onclick = () => show(index + 1);
function motion() {
	document.body.classList.toggle("quiet", quiet);
	toggle.innerHTML = quiet
		? '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>'
		: '<svg viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="3"/></svg>';
	toggle.title = quiet ? "Enable animations" : "Pause animations";
	toggle.setAttribute("aria-label", toggle.title);
}
toggle.onclick = () => {
	quiet = !quiet;
	motion();
	get("article").dispatchEvent(new Event("motionchange"));
	if (index === 0) show(index, true);
	else if (quiet)
		gsap.globalTimeline
			.getChildren()
			.filter((t) => t.repeat() === 0)
			.forEach((t) => {
				t.progress(1);
			});
};
reduced.onchange = () => {
	quiet = reduced.matches;
	motion();

	show(index, true);
};
if (!document.fullscreenEnabled) full.hidden = true;
full.onclick = async () => {
	try {
		if (document.fullscreenElement) await document.exitFullscreen();
		else await document.documentElement.requestFullscreen();
	} catch {
		full.hidden = true;
	}
};
document.addEventListener("fullscreenchange", () => {
	full.title = document.fullscreenElement ? "Exit full screen" : "Full screen";
	full.setAttribute("aria-label", full.title);
});
window.addEventListener("keydown", (e) => {
	if (
		e.target instanceof HTMLInputElement ||
		e.altKey ||
		e.ctrlKey ||
		e.metaKey
	)
		return;
	if (e.key === "ArrowRight" || e.key === "PageDown") {
		e.preventDefault();
		show(index + 1);
	}
	if (e.key === "ArrowLeft" || e.key === "PageUp") {
		e.preventDefault();
		show(index - 1);
	}
	if (/^[1-7]$/.test(e.key)) show(+e.key - 1);
});
window.addEventListener("hashchange", readHash);
motion();
readHash();
