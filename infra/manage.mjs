import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { checkServices } from "./preflight.mjs";
import { ensureBudget } from "./budget.mjs";

const cli = existsSync("build/tools/aws") ? "build/tools/aws" : "aws";
const profile = "afterframe-dev",
	region = "ap-south-1",
	name = "afterframe-dev",
	base = `${name}-bootstrap`;
const op = process.argv[2];
const safe = join(homedir(), ".afterframe");
const local = process.env.AF_LOOPBACK === "1";
const dir = local ? "build/loopback" : "build/dev";
const digest = (data) => createHash("sha256").update(data).digest("hex");
function aws(...args) {
	try {
		const raw = execFileSync(
			cli,
			[
				...args,
				...(process.env.AF_EPHEMERAL === "yes" ? [] : ["--profile", profile]),
				"--region",
				args[0] === "organizations" ? "us-east-1" : region,
				"--no-cli-pager",
				"--output",
				"json",
			],
			{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
		);
		return raw.trim() ? JSON.parse(raw) : {};
	} catch (e) {
		const info = String(e.stderr || "");

		const code =
			info.match(/\(([A-Za-z0-9.]+)\)/)?.[1] ||
			"Check CLI session and permissions";
		const action = info.match(/perform: ([a-z0-9-]+:[a-zA-Z0-9]+)/)?.[1];
		throw Error([args[0], args[1], code, action].filter(Boolean).join(" "));
	}
}
function outputs(stack) {
	const s = aws("cloudformation", "describe-stacks", "--stack-name", stack)
		.Stacks[0];
	if (!s.Tags.some((t) => t.Key === "Project" && t.Value === "AFTERFRAME"))
		throw Error("Unrecognized stack");
	return Object.fromEntries(s.Outputs.map((o) => [o.OutputKey, o.OutputValue]));
}
function create(stack, file, params) {
	const path = join(safe, `parameters-${randomBytes(12).toString("hex")}.json`);
	writeFileSync(
		path,
		JSON.stringify(
			Object.entries(params).map(([ParameterKey, ParameterValue]) => ({
				ParameterKey,
				ParameterValue,
			})),
		),
		{ mode: 0o600, flag: "wx" },
	);
	try {
		aws(
			"cloudformation",
			"create-stack",
			"--stack-name",
			stack,
			"--template-body",
			`file://${dir}/${file}.json`,
			"--parameters",
			`file://${path}`,
			"--tags",
			"Key=Project,Value=AFTERFRAME",
			"Key=Environment,Value=dev",
			"--capabilities",
			"CAPABILITY_IAM",
			"--timeout-in-minutes",
			"40",
		);
	} finally {
		rmSync(path);
	}
	console.log("Waiting for", stack);
	aws("cloudformation", "wait", "stack-create-complete", "--stack-name", stack);
	return outputs(stack);
}
function destroy(stack, buckets) {
	for (const bucket of buckets) {
		if (!bucket.startsWith("afterframe-dev-"))
			throw Error("Bucket outside project");
		aws("s3", "rm", `s3://${bucket}/`, "--recursive", "--only-show-errors");
	}
	aws("cloudformation", "delete-stack", "--stack-name", stack);
	aws("cloudformation", "wait", "stack-delete-complete", "--stack-name", stack);
}
function run() {
	const identity = aws("sts", "get-caller-identity");
	if (!/^arn:aws:(sts|iam)::\d{12}:(assumed-role|user)\//.test(identity.Arn))
		throw Error("Use a scoped IAM role or development user. Root refused.");
	const account = identity.Account;
	const pin = join(safe, "account");
	if (existsSync(pin) && readFileSync(pin, "utf8") !== account)
		throw Error("Account mismatch");
	const keyPath = join(safe, "lab-code");
	console.log("Non-root identity verified. Mumbai dev only.");
	if (op === "budget") {
		if (process.env.AF_CONFIRM_DEV !== name)
			throw Error("Budget operation disabled");
		ensureBudget(
			aws,
			account,
			safe,
			readFileSync(join(safe, "budget-email"), "utf8").trim(),
		);
		return;
	}
	if (op === "destroy") {
		if (!existsSync(pin) || process.env.AF_CONFIRM_DESTROY !== name)
			throw Error("Set AF_CONFIRM_DESTROY=afterframe-dev after approval.");
		const current = outputs(name),
			core = outputs(base);
		if (Boolean(current.Gateway) !== local)
			throw Error("Wrong deployment mode");
		destroy(name, [current.Web, current.Media].filter(Boolean));
		destroy(base, [core.Bucket]);
		rmSync(local ? join(safe, "loopback.json") : keyPath, { force: true });
		console.log(
			"Dev stacks deleted. The separate account budget remains in place.",
		);
		return;
	}
	checkServices(aws, dir);
	const localEmail = join(safe, "budget-email");
	let contact = existsSync(localEmail)
		? readFileSync(localEmail, "utf8").trim()
		: process.env.AF_BUDGET_EMAIL;
	if (!contact) {
		try {
			contact = aws(
				"organizations",
				"describe-account",
				"--account-id",
				account,
			).Account.Email;
		} catch {
			throw Error(
				"Account email unavailable. Supply the approved budget address via AF_BUDGET_EMAIL locally.",
			);
		}
	}
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact))
		throw Error("Invalid budget address");
	console.log("Template, concurrency and budget destination checks passed.");
	if (op !== "deploy") return;
	if (process.env.AF_CONFIRM_DEV !== name)
		throw Error("Deployment disabled. Require AF_CONFIRM_DEV=afterframe-dev.");
	mkdirSync(safe, { recursive: true, mode: 0o700 });
	writeFileSync(pin, account, { mode: 0o600 });
	const stacks = aws("cloudformation", "list-stacks").StackSummaries.filter(
		(s) => s.StackStatus !== "DELETE_COMPLETE",
	);
	if (stacks.some((s) => s.StackName === name))
		throw Error("Stack already exists. Refusing replacement.");
	ensureBudget(aws, account, safe, contact);
	const core = stacks.some((s) => s.StackName === base)
		? outputs(base)
		: create(base, "bootstrap", {});
	const budget = aws(
		"budgets",
		"describe-budget",
		"--account-id",
		account,
		"--budget-name",
		"afterframe-dev-account-guard",
	).Budget;
	if (
		Number(budget.BudgetLimit.Amount) !== 5 ||
		budget.BudgetLimit.Unit !== "USD" ||
		budget.TimeUnit !== "MONTHLY"
	)
		throw Error("Unexpected budget");
	const codeKey = `${digest(readFileSync(`${dir}/handler.zip`))}.zip`;
	aws(
		"s3api",
		"put-object",
		"--bucket",
		core.Bucket,
		"--key",
		codeKey,
		"--body",
		`${dir}/handler.zip`,
	);
	const code = randomBytes(24).toString("hex");
	const originToken = randomBytes(32).toString("hex");
	if (!local) writeFileSync(keyPath, code, { mode: 0o600 });
	const live = create(name, "stack", {
		Artifacts: core.Bucket,
		CodeKey: codeKey,
		...(local ? {} : { LabHash: digest(code) }),
		OriginToken: originToken,
	});
	if (local) {
		if (!/^[a-z0-9]{10}$/.test(live.Gateway)) throw Error("Invalid gateway");
		writeFileSync(
			join(safe, "loopback.json"),
			JSON.stringify({ id: live.Gateway, token: originToken }),
			{ mode: 0o600 },
		);
		console.log("Mumbai API ready for the loopback demo");
		return;
	}
	// Explicit allowlist, no working directory sync.
	const assets = readdirSync(`${dir}/web/assets`)
		.filter((s) => /^[\w.-]+\.(css|js|jpg|woff2?)$/.test(s))
		.map((s) => `assets/${s}`);
	for (const file of [
		...assets,
		"frame-180.png",
		"frame-192.png",
		"frame-512.png",
		"garba-house.mp4",
		"garba-stage.mp4",
		"manifest.webmanifest",
		"index.html",
	]) {
		aws(
			"s3",
			"cp",
			`${dir}/web/${file}`,
			`s3://${live.Web}/${file}`,
			"--cache-control",
			"private,no-store",
			"--only-show-errors",
		);
	}
	writeFileSync(join(safe, "domain"), live.Domain, { mode: 0o600 });
	console.log(`Private test URL https://${live.Domain}/`);
}
try {
	run();
} catch (e) {
	console.error(e.message);
	process.exitCode = 1;
}
