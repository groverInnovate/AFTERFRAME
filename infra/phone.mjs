import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { build } from "esbuild";

const web = "build/dev/web",
	stage = "build/phone";
mkdirSync(stage + "/public", { recursive: true });
const assets = new Set(readdirSync(web + "/assets"));
for (const file of assets)
	if (!/^[\w.-]+\.(?:css|js|woff2?)$/.test(file))
		throw Error("Unexpected asset");
if (
	readdirSync(stage + "/public").some(
		(f) =>
			![
				"assets",
				"how-it-works.html",
				"manifest.webmanifest",
				"frame-180.png",
				"frame-192.png",
				"frame-512.png",
				"gate.js",
			].includes(f),
	)
)
	throw Error("Unexpected staged file");
if (existsSync(stage + "/public/assets"))
	for (const file of readdirSync(stage + "/public/assets")) {
		if (!assets.has(file) && /^[\w.-]+\.(?:css|js|woff2?)$/.test(file))
			unlinkSync(stage + "/public/assets/" + file);
		else if (!assets.has(file)) throw Error("Unexpected staged asset");
	}
for (const file of readdirSync(web)) {
	if (file === "index.html") continue;
	if (
		!/^(how-it-works\.html|assets|manifest\.webmanifest|frame-\d+\.png)$/.test(
			file,
		)
	)
		throw Error("Unexpected file " + file);
	cpSync(web + "/" + file, stage + "/public/" + file, { recursive: true });
}
cpSync("infra/phone.json", stage + "/vercel.json");
cpSync("infra/gate.js", stage + "/public/gate.js");
writeFileSync(stage + "/.vercelignore", ".env*\nnode_modules\n*.log\n");
await build({
	entryPoints: ["infra/relay.ts"],
	outfile: stage + "/api/bridge.mjs",
	bundle: true,
	platform: "node",
	format: "esm",
	define: {
		PUBLIC_PROTOTYPE: JSON.stringify(process.env.AF_OPEN === "1"),
		AF_GATE: JSON.stringify(readFileSync("infra/gate.html", "utf8")),
		AF_INDEX: JSON.stringify(readFileSync(web + "/index.html", "utf8")),
	},
});
