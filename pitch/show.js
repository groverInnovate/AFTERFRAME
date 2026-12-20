(() => {
	const get = (id) => document.getElementById(id);
	const slides = Array.from(document.querySelectorAll("section"));
	const main = document.querySelector("main"),
		notes = document.querySelector("dialog");
	const pad = (n) => String(n).padStart(2, "0");
	const duration = (i) => Number(slides[i].dataset.seconds) * 1000;
	const reduce = matchMedia("(prefers-reduced-motion:reduce)");
	let index = 0,
		remaining = duration(0),
		deadline = 0,
		timer = 0,
		idle = 0,
		started = 0;
	let transition = 0;
	// Each half has its own timer, counter and speaker notes. Never auto-advance past the live demo break.
	const split = slides.indexOf(get("use-cases"));
	const first = () => (index < split ? 0 : split);
	const limit = () => (index < split ? split : slides.length);
	function script() {
		get("note-title").textContent = first() ? "Use cases" : "Dadaji’s dance";
		const list = notes.querySelector("ol");
		list.replaceChildren();
		let elapsed = 0;
		for (const slide of slides.slice(first(), limit())) {
			const row = document.createElement("li"),
				time = document.createElement("time");
			time.textContent = Math.floor(elapsed / 60) + ":" + pad(elapsed % 60);
			row.append(time, slide.querySelector(".script").textContent);
			list.append(row);
			elapsed += Number(slide.dataset.seconds);
		}
		get("duration").textContent = elapsed + " seconds";
	}
	// A schematic rhythm. The two illustrations visibly share the same phrase.
	document.querySelectorAll(".level").forEach((track, i) => {
		for (let j = 0; j < 172; j++) {
			const bar = document.createElement("b");
			const t = j / 172,
				common = t > 0.38 && t < 0.62;
			const variation = common ? 0 : i * 32;
			const hit = (Math.cos(j * 0.56 + variation) + 1) / 2;
			const height =
				(10 +
					44 * hit ** 3 +
					34 * Math.sin(j * 4.6 + variation) ** 4 +
					10 * Math.cos(j * 0.19)) *
				(common ? 1 : 0.77);
			bar.style.setProperty("--peak", Math.max(4, height) + "%");
			bar.style.setProperty("--lag", -(j % 11) * 0.12 + "s");
			track.append(bar);
		}
	});
	const hud = () => document.body.classList;
	function wake() {
		clearTimeout(idle);
		hud().remove("idle");
		idle = setTimeout(() => {
			if (!document.querySelector("nav:hover") && !notes.open)
				hud().add("idle");
		}, 3400);
	}
	function setIcon(id, icon, title) {
		const button = get(id);
		button.querySelector("use").setAttribute("href", "#" + icon);
		button.ariaLabel = button.title = title;
	}
	function playIcon() {
		setIcon(
			"run",
			timer ? "pause" : "play",
			timer ? "Pause timed slides (P)" : "Play timed slides (P)",
		);
	}
	function pause() {
		if (timer) remaining = Math.max(0, deadline - performance.now());
		clearTimeout(timer);
		timer = 0;
		playIcon();
	}
	function schedule() {
		deadline = performance.now() + remaining;
		timer = setTimeout(() => {
			if (index === limit() - 1) {
				pause();
				if (score.on) music();
				return;
			}
			go(index + 1, true);
		}, remaining);
		playIcon();
	}
	function go(to, automatic = false) {
		if (to < 0 || to >= slides.length) return;
		pause();
		const old = slides[index],
			previousStart = first();
		clearTimeout(transition);
		index = to;
		remaining = duration(index);
		if (first() !== previousStart && score.on) music();
		if (previousStart !== first() || !notes.querySelector("li")) script();
		slides.forEach((slide, i) => {
			slide.classList.toggle(
				"leaving",
				slide === old && i !== index && !reduce.matches,
			);
			slide.classList.toggle("active", i === index);
			slide.setAttribute("aria-hidden", i !== index);
		});
		notes.querySelectorAll("li").forEach((row, i) => {
			row.setAttribute(
				"aria-current",
				i + first() === index ? "step" : "false",
			);
		});
		transition = setTimeout(() => old.classList.remove("leaving"), 1050);
		get("count").textContent =
			pad(index - first() + 1) + " / " + pad(limit() - first());
		get("status").textContent =
			"Slide " +
			(index - first() + 1) +
			" of " +
			(limit() - first()) +
			". " +
			slides[index].querySelector(".script").textContent;
		get("prev").disabled = !index;
		get("next").disabled = index === slides.length - 1;
		const label =
			index === split - 1
				? "Use cases after the demo (U)"
				: "Next slide (Space or →)";
		get("next").ariaLabel = get("next").title = label;
		clearInterval(started);
		if (index === 2) {
			const start = performance.now();
			const clock = () => {
				const sec = Math.min(8, (performance.now() - start) / 1000);
				get("clock").textContent =
					"00:" + pad(Math.floor(sec)) + ":" + pad(Math.floor((sec % 1) * 24));
				if (sec >= 8) clearInterval(started);
			};
			if (!reduce.matches) {
				clock();
				started = setInterval(clock, 42);
			} else get("clock").textContent = "00:08:00";
		}
		score.scene(index);
		if (automatic) schedule();
	}
	function autoplay() {
		if (timer) {
			pause();
			wake();
			return;
		}
		if (remaining < 50 || index === limit() - 1) go(first());
		schedule();
		hud().add("idle");
	}
	function music() {
		try {
			score.toggle(index);
		} catch {
			get("status").textContent = "Music is unavailable in this browser.";
			return;
		}
		setIcon(
			"music",
			score.on ? "speaker" : "muted",
			score.on ? "Mute music (S)" : "Turn on music (S)",
		);
		get("music").setAttribute("aria-pressed", score.on);
	}
	function read() {
		if (notes.open) {
			notes.close();
			return;
		}
		pause();
		notes.showModal();
		notes
			.querySelector('li[aria-current="step"]')
			.scrollIntoView({ block: "nearest" });
	}
	async function fullscreen() {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await document.documentElement.requestFullscreen();
			hud().add("idle");
		} catch {
			hud().toggle("hide");
			get("status").textContent =
				"Use your browser’s full screen command. H toggles controls.";
		}
	}
	notes.onclose = wake;
	const back = () => go(index - 1),
		next = () => go(index + 1);
	for (const [key, action] of Object.entries({
		prev: back,
		next,
		run: autoplay,
		music,
		notes: read,
		full: fullscreen,
		close: read,
	})) {
		get(key).onclick = (e) => {
			if (e.detail) e.currentTarget.blur();
			action();
		};
	}
	let pointer;
	main.onpointerdown = (e) => {
		pointer = e.clientX;
	};
	main.onpointerup = (e) => {
		if (e.button !== 0 || pointer === undefined) return;
		const dx = e.clientX - pointer;
		pointer = undefined;
		if (Math.abs(dx) > 38) dx < 0 ? next() : back();
		else if (
			e.pointerType === "touch" &&
			hud().contains("idle") &&
			!hud().contains("hide")
		)
			wake();
		else if (e.clientX < innerWidth * 0.2) back();
		else next();
	};
	document.addEventListener("pointermove", wake);
	document.querySelector("nav").onpointerleave = wake;
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) {
			pause();
			if (score.on) music();
		}
	});
	document.addEventListener("keydown", (e) => {
		if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
		const k = e.key.toLowerCase();
		if (notes.open && k !== "n") return;
		if (k === " " && e.target.closest("button")) return;
		const action = {
			arrowright: next,
			" ": next,
			pagedown: next,
			arrowleft: back,
			pageup: back,
			home: () => go(0),
			u: () => go(split),
			end: () => go(slides.length - 1),
			s: music,
			p: autoplay,
			n: read,
			f: fullscreen,
			h: () => {
				document.activeElement.blur();
				hud().toggle("hide");
				wake();
			},
		}[k];
		if (action) {
			e.preventDefault();
			action();
		}
	});
	const openPart = () => go(location.hash === "#use-cases" ? split : 0);
	window.addEventListener("hashchange", openPart);
	openPart();
	wake();
})();
