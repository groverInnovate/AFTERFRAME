import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (file, encoding = "utf8") =>
	readFileSync(new URL(file, import.meta.url), encoding);
function embed(file) {
	const type = file.endsWith(".woff2") ? "font/woff2" : "image/jpeg";
	return "data:" + type + ";base64," + read(file, "base64");
}
const css = read("stage.css").replace(
	/url\(["']?([^"')]+)["']?\)/g,
	(_, path) => `url("${embed(path)}")`,
);
const html = read("index.html")
	.replace(
		/<link rel="stylesheet" href="stage.css"\s*\/?>/,
		() => `<style>${css}</style>`,
	)
	.replace(
		/<script src="(.+?\.js)"><\/script>/g,
		(_, path) => `<script>${read(path)}</script>`,
	)
	.replace(/src="(.*?\.jpg)"/g, (_, path) => `src="${embed(path)}"`);
const licenses = [
	"@fontsource/instrument-serif",
	"@fontsource-variable/instrument-sans",
]
	.map((name) => read("../node_modules/" + name + "/LICENSE"))
	.join("\n");
const dest = new URL("../build/AFTERFRAME.html", import.meta.url);
mkdirSync(new URL(".", dest), { recursive: true });
writeFileSync(dest, html + "\n<!--\n" + licenses + "\n-->\n");
console.log(dest.pathname);
