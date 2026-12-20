export function peaks(
	canvas: HTMLCanvasElement,
	data: Float32Array,
	color = "#fff",
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const { width: w, height: h } = canvas;
	ctx.clearRect(0, 0, w, h);
	const count = Math.max(48, Math.round(canvas.clientWidth / 4));
	const bins = Array.from({ length: count }, (_, i) => {
		let energy = 0;
		const a = Math.floor((i * data.length) / count),
			b = Math.floor(((i + 1) * data.length) / count);
		for (let j = a; j < b; j++) energy += data[j] ** 2;
		return Math.sqrt(energy / (b - a));
	});
	const max = Math.max(...bins, 0.0001);
	ctx.fillStyle = color;
	const gap = w / bins.length;
	bins.forEach((v, i) => {
		const height = 3 + ((h - 4) * v) / max;
		ctx.fillRect(i * gap, (h - height) / 2, gap * 0.56, height);
	});
}
