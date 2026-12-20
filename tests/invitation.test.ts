import assert from "node:assert/strict";
import { test } from "node:test";
import jsQR from "jsqr";
import { canScan, inviteImage } from "../src/invitation";

test("Local invitations stay on their device, shareable HTTPS gets an offline QR", () => {
	for (const u of [
		"http://example.org",
		"https://127.0.0.1:4179",
		"https://localhost",
		"https://[::1]",
		"https://a.localhost",
	])
		assert.equal(canScan(u), false);
	assert.equal(canScan("https://demo.example.org"), true);
	const link =
		"https://demo.example.org/#guest/12345678-1234-1234-1234-123456789abc/" +
		"ab".repeat(32);
	const { size, pixels } = inviteImage(link);
	assert.equal(jsQR(pixels, size, size)?.data, link);
});
