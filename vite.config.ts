import { readFileSync } from "node:fs";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";
import { service } from "./src/service";

function attach(server: ViteDevServer | PreviewServer) {
	const api = service();
	server.middlewares.use((req, res, next) => {
		if (req.url?.startsWith("/v1/")) void api(req, res);
		else next();
	});
}
export default {
	preview: {
		headers: {
			"Content-Security-Policy":
				"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
			"Referrer-Policy": "no-referrer",
			"X-Content-Type-Options": "nosniff",
			"Permissions-Policy": "camera=(), microphone=(), geolocation=()",
		},
	},
	build: {
		copyPublicDir: false,
		rollupOptions: { input: ["index.html", "how-it-works.html"] },
	},
	plugins: [
		{
			name: "app-icons",
			generateBundle() {
				for (const fileName of [
					"manifest.webmanifest",
					"frame-180.png",
					"frame-192.png",
					"frame-512.png",
				])
					this.emitFile({
						type: "asset",
						fileName,
						source: readFileSync("public/" + fileName),
					});
			},
		} satisfies Plugin,
		{
			name: "loopback",
			configureServer: attach,
			configurePreviewServer: attach,
		},
	],
	optimizeDeps: { include: ["fft.js", "mediabunny"] },
};
