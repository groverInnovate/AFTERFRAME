import assert from "node:assert/strict";
import { test } from "node:test";
import { permittedRoute, role, session } from "../infra/relay";

test("Only signed hosts can create rooms and guest links cannot unlock host routes", () => {
	const room = "9a19ddb2-67d6-4d61-85f2-0576f262711a";
	const secret = "b".repeat(64),
		auth = session(secret, "host", 100);
	assert.equal(role(secret, auth, 50), "host");
	assert.equal(role(secret, auth, 101), "");
	assert.equal(role(secret, auth + "e", 50), "");
	assert.equal(permittedRoute("host", "new"), true);
	assert.equal(permittedRoute("guest", "new"), false);
	assert.equal(permittedRoute("", room + "/upload"), false);
	assert.equal(permittedRoute("guest", room + "/complete"), true);
	assert.equal(permittedRoute("guest", room + "/delete"), false);
	assert.equal(permittedRoute("host", room + "/../new"), false);
});
