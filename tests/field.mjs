// Load the actual media and matching modules into an isolated, offline Chrome page.
import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { z } from "zod";

const file = z.string().regex(/^[a-z0-9_-]+\.(mp4|mov|webm)$/i);
const cases = z
	.array(
		z.strictObject({
			session: z.number().int().positive(),
			host: file,
			start: z.number().nonnegative(),
			length: z.number().min(3).max(15),
			guests: z
				.array(z.strictObject({ file, expectedMs: z.number().nullable() }))
				.min(1)
				.max(10),
		}),
	)
	.min(1);
const manifest = process.argv[2];
const dir = realpathSync(manifest ? dirname(manifest) : "public");
const runs = cases.parse(
	manifest
		? JSON.parse(readFileSync(manifest, "utf8"))
		: [
				{
					session: 1,
					host: "house.mp4",
					start: 1,
					length: 8,
					guests: [
						{ file: "stage.mp4", expectedMs: 2250 },
						{ file: "guard.mp4", expectedMs: null },
					],
				},
				{
					session: 1,
					host: "house.mp4",
					start: 2,
					length: 6,
					guests: [{ file: "guard.mp4", expectedMs: null }],
				},
			],
);
const script = await build({
	stdin: {
		contents:
			'export {read} from "./src/media"; export {find,describeSound} from "./src/signal";',
		resolveDir: process.cwd(),
	},
	bundle: true,
	write: false,
	format: "iife",
	globalName: "AF",
});
const b = await chromium.launch({ channel: "chrome" });
try {
	const p = await b.newPage({ serviceWorkers: "block" });
	await p.route("**/*", (route) =>
		route.request().url() === "http://localhost/"
			? route.fulfill({
					contentType: "text/html",
					body: "<input type=file multiple>",
				})
			: route.abort(),
	);
	await p.goto("http://localhost/");
	await p.addScriptTag({ content: script.outputFiles[0].text });
	await p.context().setOffline(true);
	let positives = 0,
		abstentions = 0,
		negatives = 0,
		falseAccepts = 0,
		wrong = 0,
		failed = 0;
	const queries = new Set(),
		comparisons = new Set();
	const sessions = new Set(),
		errors = [];
	for (const run of runs) {
		const positive = run.guests.some((g) => g.expectedMs !== null);
		const queryId = JSON.stringify([run.host, run.start, run.length]);
		if (manifest) {
			assert.ok(!queries.has(queryId), "Duplicate host interval");
			queries.add(queryId);
			for (const guest of run.guests) {
				const key = JSON.stringify([run.host, guest.file, run.start]);
				assert.ok(!comparisons.has(key), "Duplicate camera comparison");
				comparisons.add(key);
			}
		}
		if (positive) {
			positives++;
			sessions.add(run.session);
		}
		negatives += run.guests.filter((g) => g.expectedMs === null).length;
		const files = [run.host, ...run.guests.map((g) => g.file)].map((name) =>
			realpathSync(resolve(dir, name)),
		);
		assert.ok(
			files.every((path) => path.startsWith(dir + sep)) &&
				new Set(files).size === files.length,
			"Use distinct local files in the manifest directory",
		);
		await p.locator("input").setInputFiles(files);
		const hits = await p.evaluate(
			async ({ start, length }) => {
				const [host, ...guests] = document.querySelector("input").files;
				const { read, describeSound, find } = window.AF;
				try {
					const { pcm } = await read(host);
					if (Math.round((start + length) * 8000) > pcm.length) return null;
					const query = describeSound(
						pcm.slice(
							Math.round(start * 8000),
							Math.round((start + length) * 8000),
						),
					).map((v) => Math.min(127, Math.max(-128, Math.round(24 * v))) / 24);
					const matches = [];
					for (const [i, file] of guests.entries()) {
						const { decision, score, offsetUs } = find(
							query,
							describeSound((await read(file)).pcm),
						);
						if (decision === "candidate")
							matches.push({ i, score, ms: offsetUs / 1000 });
					}
					return matches.sort((a, b) => b.score - a.score);
				} catch {
					return null;
				}
			},
			{ start: run.start, length: run.length },
		);
		if (!hits) {
			failed++;
			continue;
		}
		falseAccepts += hits.filter(
			(h) => run.guests[h.i].expectedMs === null,
		).length;
		if (!positive) continue;
		if (!hits.length) {
			abstentions++;
			continue;
		}
		const top = hits[0],
			expected = run.guests[top.i].expectedMs;
		if (expected === null || Math.abs(top.ms - expected) > 100) wrong++;
		else errors.push(top.ms - expected);
	}
	const absolute = errors.map(Math.abs).sort((a, b) => a - b);
	const percentile = (f) =>
		absolute[Math.ceil(f * absolute.length) - 1] ?? null;
	const p50 =
		absolute.length && absolute.length % 2 === 0
			? (absolute[absolute.length / 2 - 1] + absolute[absolute.length / 2]) / 2
			: percentile(0.5);
	const meetsCounts = positives >= 30 && sessions.size >= 5 && negatives >= 100;
	const meetsTargets =
		meetsCounts &&
		!failed &&
		!falseAccepts &&
		errors.length / positives >= 0.9 &&
		p50 !== null &&
		p50 <= 50;
	console.log({
		mode: manifest ? "local manifest" : "synthetic smoke",
		positiveSessions: sessions.size,
		positives,
		correct: errors.length,
		abstentions,
		wrong,
		failed,
		negatives,
		falseAccepts,
		signedErrorsMs: errors,
		p50,
		p95: percentile(0.95),
		meetsCounts,
		meetsTargets,
	});
	if (manifest ? !meetsTargets : errors.length !== 1 || failed || falseAccepts)
		process.exitCode = 1;
} finally {
	await b.close();
}
