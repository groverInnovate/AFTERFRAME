import "./coverage.css";

export type Span = { shift: number; length: number };
export function covers(span: Span, seconds: number) {
	return seconds >= span.shift && seconds < span.shift + span.length;
}
export function timeline(
	parent: HTMLElement,
	total: number,
	spans: Span[],
	active: number,
	select?: (index: number) => void,
	stage = false,
	firstCamera = 2,
) {
	const list = document.createElement("div");
	list.className = "coverage";
	list.setAttribute("role", "group");
	list.setAttribute("aria-label", "Camera coverage in seconds");
	const percent = (v: number) =>
		`${Math.min(100, Math.max(0, (100 * v) / total))}%`;
	for (const [i, span] of [{ shift: 0, length: total }, ...spans].entries()) {
		const index = i - 1;
		const name =
			i === 0 ? "Original" : stage ? "Stage" : `Angle ${firstCamera + index}`;
		const row = document.createElement("div");
		row.className = "coverageRow";
		const label = document.createElement("strong");
		label.textContent = name;
		const rail = document.createElement("div");
		rail.className = "coverageRail";
		const bar = document.createElement("div");
		bar.style.left = percent(span.shift);
		bar.style.width = percent(span.length);
		rail.append(bar);
		const seconds = document.createElement("span");
		seconds.textContent = `${span.shift.toFixed(2)}–${(span.shift + span.length).toFixed(2)} s`;
		row.append(label, rail, seconds);
		if (index === active) row.dataset.active = "true";
		if (select && i > 0 && spans.length > 1) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "coverageChoice";
			button.setAttribute(
				"aria-label",
				`Compare ${name}, ${seconds.textContent}`,
			);
			button.setAttribute("aria-pressed", String(active === index));
			button.onclick = () => select(index);
			button.append(row);
			list.append(button);
		} else list.append(row);
	}
	parent.append(list);
	return (time: number) => list.style.setProperty("--cursor", percent(time));
}
