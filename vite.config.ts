import type { PreviewServer, ViteDevServer } from "vite";
import { service } from "./src/service";

function attach(server: ViteDevServer | PreviewServer) {
	const api = service();
	server.middlewares.use((req, res, next) => {
		if (req.url?.startsWith("/v1/")) void api(req, res);
		else next();
	});
}
export default {
	plugins: [
		{
			name: "loopback",
			configureServer: attach,
			configurePreviewServer: attach,
		},
	],
	optimizeDeps: { include: ["fft.js", "mediabunny"] },
};
