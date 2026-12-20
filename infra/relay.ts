import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { approval, request } from "../src/contract";
import { createLimiter } from "./limits";

declare const PUBLIC_PROTOTYPE: boolean;
const allow = createLimiter();
declare const AF_INDEX: string;
declare const AF_GATE: string;
const origin = "https://afterframe-mumbai.vercel.app";
const room = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const key = /^[a-f0-9]{64}$/;
type Access = "host" | "guest";
export function session(secret: string, access: Access, expires: number) {
	const body = access + "." + expires;
	return (
		body +
		"." +
		createHmac("sha256", secret)
			.update("afterframe/session/" + body)
			.digest("hex")
	);
}
export function role(secret: string, cookie: string, now: number): Access | "" {
	const [access, expires] = cookie.split(".");
	if (
		(access !== "host" && access !== "guest") ||
		!Number.isSafeInteger(+expires) ||
		+expires <= now
	)
		return "";
	const expected = Buffer.from(session(secret, access, +expires)),
		actual = Buffer.from(cookie);
	return expected.length === actual.length && timingSafeEqual(expected, actual)
		? access
		: "";
}
export function permittedRoute(access: string, path: string) {
	if (access !== "host" && access !== "guest") return false;
	if (path === "new") return access === "host";
	const pieces = path.split("/");
	if (pieces.length !== 2 || !room.test(pieces[0])) return false;
	return (
		["query", "approve", "upload", "complete", "withdraw"].includes(
			pieces[1],
		) ||
		(access === "host" &&
			["results", "play", "close", "delete"].includes(pieces[1]))
	);
}
export default async function handler(
	req: IncomingMessage & { body?: unknown },
	res: ServerResponse,
) {
	res.setHeader("Cache-Control", "private, no-store");
	res.setHeader(
		"Content-Security-Policy",
		"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: https://*.s3.ap-south-1.amazonaws.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
	);
	const end = (code: number, body = "{}", type = "application/json") => {
		res.statusCode = code;
		res.setHeader("Content-Type", type + "; charset=utf-8");
		res.end(body);
	};
	try {
		const h = req.headers;
		if ("https://" + h.host !== origin) return end(403);
		const { id, token, hostHash } = JSON.parse(process.env.AF_CONFIG || "{}");
		if (!/^[a-z0-9]{10}$/.test(id) || !key.test(token) || !key.test(hostHash))
			return end(503);
		const cookie = h.cookie?.match(/(?:^|;\s*)__Host-af=([^;]+)/)?.[1] || "";
		// Public mode allows all clients to request routes. The Mumbai service
		// always authenticates the distinct per-room owner, invitation, grant and receipt.
		const access = PUBLIC_PROTOTYPE ? "host" : role(token, cookie, Date.now());
		if (PUBLIC_PROTOTYPE && req.method === "GET")
			return end(200, AF_INDEX, "text/html");
		if (req.method === "GET")
			return end(
				200,
				access && !new URL(req.url || "/", origin).searchParams.has("host")
					? AF_INDEX.replace(
							'<html lang="en">',
							'<html lang="en" data-access="' + access + '">',
						)
					: AF_GATE,
				"text/html",
			);
		const route = h["x-af-route"];
		if (
			req.method !== "POST" ||
			h.origin !== origin ||
			h["x-afterframe"] !== "1" ||
			h["content-type"] !== "application/json" ||
			typeof route !== "string"
		)
			return end(403);
		const raw =
			typeof req.body === "string" ? req.body : JSON.stringify(req.body);
		if (!raw || Buffer.byteLength(raw) > (route === "new" ? 120000 : 2048))
			return end(413);
		if (PUBLIC_PROTOTYPE && route === "unlock") return end(403);
		if (
			route !== "unlock" &&
			(!permittedRoute(access, route) ||
				!/^Bearer [a-f0-9]{64}$/.test(h.authorization || ""))
		)
			return end(403);
		if (!allow(String(h["x-real-ip"] || "unknown"), route)) {
			res.setHeader("Retry-After", "600");
			return end(429);
		}
		if (route === "new" && !request.safeParse(JSON.parse(raw)).success)
			return end(400);
		if (
			route.endsWith("/approve") &&
			!approval.safeParse(JSON.parse(raw)).success
		)
			return end(400);

		const send = (path: string, auth: string, body: string) =>
			fetch(
				"https://" + id + ".execute-api.ap-south-1.amazonaws.com/v1/" + path,
				{
					method: "POST",
					redirect: "error",
					signal: AbortSignal.timeout(25000),
					headers: {
						"content-type": "application/json",
						"x-origin-token": token,
						"x-afterframe": "1",
						authorization: auth,
					},
					body,
				},
			);
		if (route === "unlock") {
			const input = JSON.parse(raw);
			let next: Access;
			if (
				typeof input?.code === "string" &&
				/^[a-f0-9]{48}$/.test(input.code) &&
				timingSafeEqual(
					createHash("sha256").update(input.code).digest(),
					Buffer.from(hostHash, "hex"),
				)
			)
				next = "host";
			else if (
				typeof input?.id === "string" &&
				room.test(input.id) &&
				typeof input.key === "string" &&
				key.test(input.key)
			) {
				const check = await send(
					input.id + "/query",
					"Bearer " + input.key,
					"{}",
				);
				await check.body?.cancel();
				if (!check.ok) return end(403);
				next = access === "host" ? "host" : "guest";
			} else return end(403);
			const ttl = 25 * 3600;
			res.setHeader(
				"Set-Cookie",
				"__Host-af=" +
					session(token, next, Date.now() + ttl * 1000) +
					"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
					ttl,
			);
			return end(200);
		}
		const response = await send(route, h.authorization || "", raw);
		return end(response.status, await response.text());
	} catch {
		return end(502);
	}
}
