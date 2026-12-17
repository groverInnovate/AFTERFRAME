import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { ensureBudget } from "../infra/budget.mjs";
import { checkServices } from "../infra/preflight.mjs";

const resources = JSON.parse(readFileSync("build/dev/stack.json")).Resources;
const gate = resources.Gate.Properties.FunctionCode["Fn::Sub"];
const token = randomBytes(24).toString("hex");
const check = runInNewContext(
	`${gate.replace("$" + "{LabHash}", createHash("sha256").update(token).digest("hex"))};handler`,
	{
		require: (name) => {
			assert.equal(name, "crypto");
			return { createHash };
		},
	},
);
const req = (uri, value) =>
	check({ request: { method: "GET", uri, cookies: { aflab: { value } } } });
assert.equal(req("/v1/new", "bad").statusCode, 403);
assert.equal(req("/", "bad").body.includes(token), false);
assert.equal(req("/index.html", token).cookies.aflab, undefined);
for (const id of ["Web", "Media"])
	assert.ok(
		Object.values(
			resources[id].Properties.PublicAccessBlockConfiguration,
		).every(Boolean),
	);
const contact = "alerts@example.invalid";
const aws = (_, op) => {
	switch (op) {
		case "describe-budget":
			return {
				Budget: {
					BudgetLimit: { Amount: "5", Unit: "USD" },
					TimeUnit: "MONTHLY",
					BudgetType: "COST",
				},
			};
		case "describe-notifications-for-budget":
			return {
				Notifications: [50, 100].map((Threshold) => ({
					Threshold,
					NotificationType: "ACTUAL",
					ComparisonOperator: "GREATER_THAN",
				})),
			};
		case "describe-subscribers-for-notification":
			return { Subscribers: [{ SubscriptionType: "EMAIL", Address: contact }] };
		default:
			throw Error("Unexpected operation");
	}
};
ensureBudget(aws, "test", "", contact);
assert.throws(
	() => ensureBudget(aws, "test", "", "different@example.invalid"),
	/destination/,
);
console.log(
	"Offline origin gate, private buckets and budget response parsing passed",
);
assert.throws(
	() =>
		checkServices((service) => {
			throw Error(
				service === "lambda"
					? "SubscriptionRequiredException"
					: "OptInRequired",
			);
		}, "offline"),
	/OptInRequired\nSubscriptionRequiredException/,
);
for (const limit of [undefined, 2, 3]) {
	const calls = [];
	const probe = () =>
		checkServices((...args) => {
			calls.push(args.at(-1));
			return { AccountLimit: { UnreservedConcurrentExecutions: limit } };
		}, "offline");
	if (limit === 3) probe();
	else assert.throws(probe, /concurrency/);
	assert.deepEqual(calls, [
		"file://offline/bootstrap.json",
		"file://offline/stack.json",
		"get-account-settings",
	]);
}
