import { analyze, render, type Source } from "./compose";
import { matchesCue } from "./cues";
import { plan } from "./director";
import { credit } from "./sample";
import "./studio.css";

const seconds = (v: number) => v.toFixed(2);
export function studio(
	root: HTMLElement,
	sources: Source[],
	back: () => void,
	permitted: () => Promise<boolean>,
	sample: boolean,
) {
	root.innerHTML = `<section class="screening">
 <div class="row"><button id="before" aria-pressed="false">Original</button><button id="after" aria-pressed="true">Suggested cut</button></div>
 <video playsinline controls preload="auto" aria-label="Recovery preview"></video>
 <div class=deck><em>Picture</em><output id=cutTime></output></div>
 <div class="editRail" aria-label="Jump to a shot" role=group></div>
 <input id=editSeek type=range min=0 value=0 step=.01 aria-label="Edit playhead">
 <progress aria-label="Rendering" id=renderProgress hidden></progress>
 <div class="editStatus" role="status">Checking camera coverage…</div>
 <div class="row"><button id="leave">Back</button><button id="saveFilm" disabled>Save MP4</button></div>
 </section>
 <aside class="studio"><em>${sample ? "Sample event" : "Private edit"} · On this device</em>
 <h1>Recover the moment</h1>
 <div id="decisions"></div>
 <fieldset disabled><div id="shots"></div>
 <label>Soundtrack<select id="mic"></select></label>
 <details><summary>Trim and adjust</summary>
 <p id="timing"></p>
 <div class="row"><label>In (s)<input type="number" step=".01" id="trimStart" min="0" value="0"></label>
 <label>Out (s)<input type="number" step=".01" id="trimEnd" value="${sources[0].length}"></label></div>
 <button id="undoEdit">Undo change</button></details>
 <button id="rebuild" class="primary">Update preview</button>
 <details id="memory"><summary>Find a moment</summary>
 <p>Search for “when was the camera blocked?” or label a moment yourself. People are only searchable through notes you add here. Notes disappear when you leave.</p>
 <label>Search cues and notes<input id="findCue" type="search" placeholder="Obstruction, motion, loud sound…"></label>
 <div id="cueResults"></div>
 <label>Note at current time<input id="cueText" maxlength="80" placeholder="Audience reaction"></label><button id="remember">Mark this instant</button></details>
 </fieldset>${sample ? credit : ""}</aside>`;
	const get = <T extends HTMLElement = HTMLElement>(s: string) =>
		root.querySelector<T>(s) as T;
	const screen = get(".screening"),
		video = get<HTMLVideoElement>("video"),
		status = get(".editStatus"),
		rail = get(".editRail");
	const button = (s: string) => get<HTMLButtonElement>(s);
	const controller = new AbortController();
	const { signal } = controller;
	let preview = "",
		lo = 0,
		hi = sources[0].length,
		original = false,
		dirty = false;
	const originalUrl = URL.createObjectURL(sources[0].file);
	const teardown = () => {
		controller.abort();
		video.pause();
		video.removeAttribute("src");
		video.load();
		URL.revokeObjectURL(originalUrl);
		if (preview) URL.revokeObjectURL(preview);
	};
	button("#leave").onclick = back;
	const playhead = () =>
		Math.max(
			lo,
			Math.min(
				hi,
				original
					? video.currentTime - sources[0].start
					: lo + video.currentTime,
			),
		);
	const jump = (t: number) => {
		video.currentTime = original ? sources[0].start + t : t - lo;
	};
	function switchView(before: boolean, t = playhead()) {
		video.pause();
		original = before;
		video.src = before ? originalUrl : preview;
		jump(t);
		button("#before").setAttribute("aria-pressed", String(before));
		button("#after").setAttribute("aria-pressed", String(!before));
	}
	const scrub = get<HTMLInputElement>("#editSeek");
	const meter = get<HTMLProgressElement>("#renderProgress");
	scrub.disabled = true;
	scrub.oninput = () => jump(+scrub.value);
	video.ontimeupdate = () => {
		if (!video.isConnected) return;
		scrub.value = String(playhead());
		get("#cutTime").textContent =
			seconds(playhead()) + " / " + seconds(hi) + " s";
		if (
			original &&
			(video.currentTime > sources[0].start + hi ||
				video.currentTime < sources[0].start + lo - 0.02)
		) {
			video.pause();
			jump(lo);
		}
		rail.style.setProperty(
			"--now",
			`${((playhead() - lo) / (hi - lo)) * 100}%`,
		);
	};
	button("#before").onclick = () => switchView(true);
	button("#after").onclick = () => switchView(false);
	const save = button("#saveFilm");
	save.onclick = async () => {
		save.disabled = true;
		try {
			if (!(await permitted())) throw Error("Edit permission unavailable.");
			if (signal.aborted || dirty) return;
			const link = document.createElement("a");
			link.href = preview;
			link.download = "AFTERFRAME.mp4";
			link.click();
		} catch {
			status.textContent = "Could not confirm permission. No file saved.";
		} finally {
			save.disabled = dirty;
		}
	};
	function busy(state: boolean) {
		get<HTMLFieldSetElement>("fieldset").disabled = state;
		button("#before").disabled = button("#after").disabled = state || !preview;
		save.disabled = state || dirty || !preview;
	}
	busy(true);
	async function start() {
		const data = await analyze(sources, signal);
		signal.throwIfAborted();
		const { step, scores, minimum } = data;
		get("#timing").textContent = data.timing.join(" • ");
		const mic = get<HTMLSelectElement>("#mic");
		const left = get<HTMLInputElement>("#trimStart"),
			right = get<HTMLInputElement>("#trimEnd");
		const history: Array<{
			locks: Map<number, number>;
			mic: number;
			from: number;
			to: number;
		}> = [];
		let state = {
			locks: new Map<number, number>(),
			mic: data.mic,
			from: 0,
			to: hi,
		};
		const choices = () => plan(scores, minimum, state.locks);
		for (const [i, value] of data.mics.entries())
			if (Number.isFinite(value))
				mic.add(
					new Option(
						sources[i].name + (i === data.mic ? " · Recommended" : ""),
						String(i),
					),
				);
		function change(next: typeof state) {
			try {
				plan(scores, minimum, next.locks);
			} catch {
				status.textContent =
					"That change would create a gap or a shot under 1.5 seconds.";
				draw();
				return;
			}
			history.push(state);
			state = next;
			mark();
		}
		function mark() {
			dirty = true;
			save.disabled = true;
			video.pause();
			status.textContent = "Update the preview to see your changes.";
			draw();
		}
		mic.onchange = () => change({ ...state, mic: +mic.value });
		left.onchange = right.onchange = () =>
			change({ ...state, from: left.valueAsNumber, to: right.valueAsNumber });
		button("#undoEdit").onclick = () => {
			const prior = history.pop();
			if (prior) {
				state = prior;
				mark();
			}
		};
		function draw() {
			mic.value = String(state.mic);
			left.value = String(state.from);
			right.value = String(state.to);
			button("#undoEdit").disabled = !history.length;
			const shots = choices(),
				list = get("#shots");
			list.replaceChildren();
			get("#decisions").textContent =
				shots.length === 1
					? "One continuous view scored best."
					: `${shots.length} shots · One continuous soundtrack`;
			for (const shot of shots) {
				const { from, to, camera } = shot;
				const row = document.createElement("div");
				row.className = "shot";
				const target = document.createElement("button");
				target.textContent = `${seconds(from * step)}–${seconds(to * step)} s`;
				target.onclick = () => {
					video.pause();
					jump(Math.min(hi, Math.max(lo, from * step + 0.04)));
				};
				const choice = document.createElement("select");
				choice.setAttribute(
					"aria-label",
					`Lock view at ${seconds(from * step)} seconds`,
				);
				const locked = Array.from(state.locks.keys()).some(
					(k) => k >= from && k < to,
				);
				choice.add(new Option(`Auto · ${sources[camera].name}`, ""));
				sources.forEach((s, i) => {
					if (scores.slice(from, to).every((r) => Number.isFinite(r[i])))
						choice.add(new Option(`Lock · ${s.name}`, String(i)));
				});
				choice.value = locked ? String(camera) : "";
				choice.onchange = () => {
					const locks = new Map(state.locks);
					for (let t = from; t < to; t++) {
						if (choice.value === "") locks.delete(t);
						else locks.set(t, +choice.value);
					}
					change({ ...state, locks });
				};
				const reason = document.createElement("small");
				reason.textContent = locked
					? "Your camera lock"
					: camera === 0
						? "Keep the original view"
						: data.cues
									.slice(from, to)
									.some((c) => c.has("possible obstruction"))
							? "Possible obstruction in original"
							: "Better detail, exposure or stability";
				row.append(target, choice, reason);
				list.append(row);
			}
		}
		let rendered = data.shots;
		const cameraAt = (t: number) =>
			rendered.find((s) => s.from * step <= t && s.to * step > t)?.camera ?? 0;
		const notes: Array<{ t: number; label: string; camera: number }> = [];

		const search = get<HTMLInputElement>("#findCue"),
			tag = get<HTMLInputElement>("#cueText");
		function results() {
			const list = get("#cueResults");
			list.replaceChildren();
			const entries = [...notes];
			data.cues.forEach((set, i) => {
				for (const cue of set)
					if (cue !== "camera change" && !data.cues[i - 1]?.has(cue)) {
						entries.push({ t: i * step, label: cue, camera: 0 });
					}
			});
			for (const shot of rendered) {
				const t = shot.from * step;
				entries.push({
					t,
					label: t ? "camera change" : "start",
					camera: shot.camera,
				});
			}
			for (const { t, label, camera } of entries.sort((a, b) => a.t - b.t)) {
				const description = `${sources[camera].name} · ${label}`;
				if (t < lo || t >= hi || !matchesCue(search.value, description))
					continue;
				const b = document.createElement("button");
				b.textContent = `${seconds(t)} s · ${description}`;
				b.onclick = () => {
					if (camera === 0 || camera === cameraAt(t))
						switchView(camera === 0, t);
					else {
						switchView(false, t);
						status.textContent = `Note from ${sources[camera].name}. Choose that camera to see its view.`;
					}
					screen.scrollIntoView({ block: "nearest" });
				};
				list.append(b);
			}
			if (!list.childElementCount)
				list.textContent = "No matching cues in this cut.";
		}
		search.oninput = results;
		button("#remember").onclick = () => {
			if (tag.value.trim()) {
				const t = playhead();
				notes.push({
					t,
					label: tag.value.trim(),
					camera: original ? 0 : cameraAt(t),
				});
				tag.value = search.value = "";
				results();
			}
		};
		async function build() {
			busy(true);
			video.pause();
			try {
				const { from, to } = state;
				if (!(from >= 0 && to <= sources[0].length && to - from >= 1.5))
					throw Error("Choose at least 1.5 seconds inside the original.");
				const shots = choices();
				meter.hidden = false;
				meter.value = 0;
				status.textContent = "Rendering on this device…";
				const out = await render(
					sources,
					shots,
					step,
					state.mic,
					signal,
					(x) => {
						meter.value = x;
						status.textContent = `Rendering · ${Math.round(x * 100)}%`;
					},
					from,
					to,
				);
				if (!(await permitted())) throw Error("Edit permission unavailable.");
				signal.throwIfAborted();
				if (preview) URL.revokeObjectURL(preview);
				preview = URL.createObjectURL(out);
				lo = from;
				hi = to;
				dirty = false;
				rendered = shots;
				const focus = data.cues.findIndex(
					(c, i) =>
						c.has("possible obstruction") && i * step >= lo && i * step < hi,
				);
				// Open on the middle of the obstruction, away from the transition.
				let end = focus + 1;
				while (
					focus >= 0 &&
					end * step < hi &&
					data.cues[end]?.has("possible obstruction")
				)
					end++;
				switchView(
					false,
					focus < 0 ? lo : Math.min(hi - 0.04, ((focus + end) / 2) * step),
				);
				scrub.disabled = false;
				scrub.min = String(lo);
				scrub.max = String(hi);
				rail.replaceChildren();
				for (const shot of shots) {
					const duration =
						Math.min(hi, shot.to * step) - Math.max(lo, shot.from * step);
					if (duration <= 0) continue;
					const bar = document.createElement("button");
					const at = Math.max(lo, shot.from * step);
					bar.textContent = sources[shot.camera].name;
					bar.title = bar.ariaLabel =
						bar.textContent +
						" · " +
						seconds(at) +
						" to " +
						seconds(at + duration) +
						" seconds";
					bar.onclick = () => switchView(false, at);
					bar.style.flex = String(duration);
					bar.dataset.alt = String(shot.camera !== 0);
					rail.append(bar);
				}
				status.textContent = `${seconds(hi - lo)} s · Sound from ${sources[state.mic].name} · Local MP4`;
				results();
			} catch (e) {
				if (!signal.aborted)
					status.textContent =
						e instanceof Error ? e.message : "Could not build the cut.";
			} finally {
				meter.hidden = true;
				if (!signal.aborted) busy(false);
			}
		}
		button("#rebuild").onclick = build;
		draw();
		await build();
	}
	void start().catch((e) => {
		if (!signal.aborted)
			status.textContent =
				e instanceof Error ? e.message : "Try another recording.";
	});
	return teardown;
}
