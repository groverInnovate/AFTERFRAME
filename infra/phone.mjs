import {
	cpSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { build } from "esbuild";

const web = "build/dev/web",
	stage = "build/phone";
mkdirSync(stage + "/public", { recursive: true });
for (const file of readdirSync(web)) {
	if (file === "index.html") continue;
	if (!/^(assets|manifest\.webmanifest|frame-\d+\.png)$/.test(file))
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
		AF_GATE: JSON.stringify(readFileSync("infra/gate.html", "utf8")),
		AF_INDEX: JSON.stringify(readFileSync(web + "/index.html", "utf8")),
	},
});
