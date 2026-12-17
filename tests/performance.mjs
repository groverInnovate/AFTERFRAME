import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const root =
	process.env.AF_RESEARCH_DIR ||
	(await mkdtemp(join(tmpdir(), "afterframe-study-")));
const ids = [
	["KptvIBhsVzw", "9GK8cJIj8pQ", "5MlPzqWPSg", "TarlWTr9aBg"],
	["6Wb6fIFZfAY", "7E2eJyhZ9kU", "GdUXNEJW9uQ", "gz0MaJ6vWhw"],
	["gNsd3Yt8Oc", "ZdPeUigZ33U", "b-wJI7x8VEs", "gka38ZmfnE8"],
];
const b = await chromium.launch({ channel: "chrome" });
try {
	const files = ids.flatMap((group, i) =>
		group.map((id, j) => {
			const path = join(root, `${i}-${j}.mp4`);
			if (!process.env.AF_CACHED)
				execFileSync("curl", [
					"-fsS",
					"--retry",
					"2",
					"--max-time",
					"40",
					"--max-filesize",
					"30000000",
					"-o",
					path,
					`https://shiranaziz.github.io/crowdsourced_audio_enhancement/data/example${2 * i + 1}/${id}.mp4`,
				]);
			return path;
		}),
	);
	const p = await b.newPage();
	await p.goto("http://localhost:5173");
	await p.waitForLoadState("networkidle");
	await p.evaluate(async () => {
		await import("/src/signal.ts");
		await import("/src/media.ts");
		const picker = document.createElement("input");
		picker.type = "file";
		picker.multiple = true;
		picker.id = "study";
		document.body.append(picker);
	});
	await p.context().setOffline(true);
	await p.locator("#study").setInputFiles(files);
	const result = await p.evaluate(async () => {
		const { read } = await import("/src/media.ts");
		const { find, describeSound } = await import("/src/signal.ts");
		const inputs = [];
		for (const file of document.querySelector("#study").files) {
			const { pcm, duration } = await read(file);
			inputs.push({ pcm, duration, d: describeSound(pcm) });
		}
		return [0, 0.37].map((delay) =>
			inputs.map(({ pcm }, i) => {
				const start = Math.min(4000, pcm.length - 24000);
				const q = describeSound(pcm.slice(start, start + 24000)).map(
					(v) => Math.min(127, Math.max(-128, Math.round(24 * v))) / 24,
				);
				const scores = inputs
					.flatMap(({ d, pcm: guest }, j) => {
						if (i === j) return [];
						const { score, decision, offsetUs } = find(
							q,
							delay
								? describeSound(guest.subarray(Math.round(delay * 8000)))
								: d,
						);
						return [
							{
								j,
								decision,
								score,
								error: offsetUs / 1000 - start / 8 + 1000 * delay,
								same: Math.floor(i / 4) === Math.floor(j / 4),
							},
						];
					})
					.sort((a, b) => b.score - a.score);
				const good = scores.filter((x) => x.decision === "candidate");
				return {
					i,
					best: scores[0].score.toFixed(3),
					off: scores[0].error,
					top: good[0]?.j ?? null,
					error: good[0]?.error ?? null,
					correct: !!good[0]?.same && Math.abs(good[0].error) <= 100,
					rank: scores[0].same,
					positive: good.filter((x) => x.same && Math.abs(x.error) <= 100)
						.length,
					false: good.filter((x) => !x.same).length,
					ambiguous: scores.filter((x) => x.same && x.decision === "ambiguous")
						.length,
				};
			}),
		);
	});
	for (const rows of result) {
		console.table(rows);
		console.log(
			"Correct, unrelated accepts",
			rows.filter((r) => r.correct).length,
			rows.reduce((n, r) => n + r.false, 0),
		);
		const errors = rows
			.filter((r) => r.correct)
			.map((r) => Math.abs(r.error))
			.sort((a, b) => a - b);
		const centile = (p) => errors[Math.ceil(p * errors.length) - 1] ?? null;
		console.log("Absolute error ms", { p50: centile(0.5), p95: centile(0.95) });
		if (
			errors.length < 10 ||
			rows.some((r) => r.false || (r.top !== null && !r.correct))
		)
			process.exitCode = 1;
	}
	for (const i of [0, 4, 8]) {
		await p.context().setOffline(false);
		await p.reload();
		await p.waitForLoadState("networkidle");
		await p.context().setOffline(true);
		await p.locator("#host").setInputFiles(files[i]);
		await p.click("#local", { timeout: 6000 });
		await p.locator("#guest").setInputFiles(files.slice(i + 1, i + 4));
		await p.waitForFunction(
			() =>
				document.querySelector("#two") ||
				(document.querySelector("#list p") &&
					!document.querySelector("#cancel")),
			null,
			{ timeout: 12000 },
		);
		console.log(
			"UI",
			i,
			(await p.locator("#two").count()) ? "candidate" : "abstain",
		);
	}
} finally {
	await b.close();
	if (!process.env.AF_RESEARCH_DIR)
		await rm(root, { recursive: true, force: true });
}
