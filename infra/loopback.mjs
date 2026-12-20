import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";

const host = "127.0.0.1:4179";
const origin = "http://" + host;
const mime = {
	".html": "text/html",
	".css": "text/css",
	".js": "text/javascript",
	".mp4": "video/mp4",
	".webmanifest": "application/manifest+json",
	".png": "image/png",
	".jpg": "image/jpeg",
	".woff": "font/woff",
	".woff2": "font/woff2",
};
export function lab({ id, token, concert = false }, forward = fetch) {
	if (!/^[a-z0-9]{10}$/.test(id) || !/^[a-f0-9]{64}$/.test(token))
		throw Error("Invalid lab configuration");
	return createServer(async (req, res) => {
		const end = (status, body = "", type = "text/plain", extra = {}) => {
			res.writeHead(status, {
				...extra,
				"Content-Type": type,
				"Cache-Control": "no-store",
				"X-Content-Type-Options": "nosniff",
				"Referrer-Policy": "no-referrer",
				"X-Frame-Options": "DENY",
			});
			res.end(body);
		};
		const h = req.headers,
			path = req.url;
		const landing =
			req.method === "GET" &&
			path === "/" &&
			h["sec-fetch-mode"] === "navigate" &&
			h["sec-fetch-dest"] === "document";
		if (h.host !== host) return end(403);
		if (
			!landing &&
			((h.origin && h.origin !== origin) ||
				![undefined, "none", "same-origin"].includes(h["sec-fetch-site"]))
		)
			return end(403);
		if (req.method === "GET") {
			const file = path === "/" ? "/index.html" : path;
			if (
				concert &&
				(file === "/concert-house.mp4" || file === "/concert-stage.mp4")
			) {
				if (h["sec-fetch-site"] !== "same-origin") return end(403);
				try {
					const bytes = readFileSync(
						join(
							"build/angles",
							file === "/concert-house.mp4" ? "h16.mp4" : "h15.mp4",
						),
					);
					const size = bytes.length;
					const headers = {
						"Accept-Ranges": "bytes",
						"Cross-Origin-Resource-Policy": "same-origin",
					};
					if (!h.range)
						return end(200, bytes, mime[".mp4"], {
							...headers,
							"Content-Length": size,
						});
					const parts = /^bytes=(\d*)-(\d*)$/.exec(h.range);
					const start = parts?.[1]
						? Number(parts[1])
						: Math.max(0, size - Number(parts?.[2]));
					const last =
						parts?.[1] && parts[2]
							? Math.min(size - 1, Number(parts[2]))
							: size - 1;
					if (!parts || start > last || start >= size)
						return end(416, "", "text/plain", {
							"Content-Range": `bytes */${size}`,
						});
					return end(206, bytes.subarray(start, last + 1), mime[".mp4"], {
						...headers,
						"Content-Length": last - start + 1,
						"Content-Range": `bytes ${start}-${last}/${size}`,
					});
				} catch {
					return end(404);
				}
			}
			if (
				!/^\/(?:index\.html|manifest\.webmanifest|frame-(?:180|192|512)\.png|garba-(?:house|stage)\.mp4|assets\/[\w.-]+\.(?:css|js|jpg|woff2?))$/.test(
					file,
				)
			)
				return end(404);
			try {
				const data = readFileSync(join("build/loopback/web", file));
				if (concert && file === "/index.html")
					return end(
						200,
						data
							.toString()
							.replace(
								'<meta charset="UTF-8">',
								'<meta charset="UTF-8"><meta name="local-concert" content="1">',
							),
						mime[".html"],
					);
				return end(200, data, mime[extname(file)]);
			} catch {
				return end(404);
			}
		}
		if (
			req.method !== "POST" ||
			h.origin !== origin ||
			h["x-afterframe"] !== "1" ||
			h["content-type"] !== "application/json" ||
			!/^\/v1\/[a-zA-Z0-9_/-]+$/.test(path)
		)
			return end(403);
		try {
			let size = 0;
			const chunks = [];
			for await (const chunk of req) {
				size += chunk.length;
				if (size > 1048576) return end(413);
				chunks.push(chunk);
			}
			const upstream = await forward(
				"https://" + id + ".execute-api.ap-south-1.amazonaws.com" + path,
				{
					method: "POST",
					redirect: "error",
					signal: AbortSignal.timeout(29000),
					body: Buffer.concat(chunks),
					headers: {
						"content-type": "application/json",
						"x-origin-token": token,
						"x-afterframe": "1",
						authorization: h.authorization || "",
					},
				},
			);
			return end(upstream.status, await upstream.text(), "application/json");
		} catch {
			return end(502);
		}
	});
}
if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const config = JSON.parse(
		readFileSync(join(homedir(), ".afterframe", "loopback.json"), "utf8"),
	);
	lab({ ...config, concert: process.argv.includes("--concert") }).listen(
		4179,
		"127.0.0.1",
		() => console.log("Private AWS demo", origin),
	);
}
