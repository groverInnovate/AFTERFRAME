import { randomUUID } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function ensureBudget(aws, account, safe, contact) {
	if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact))
		throw Error("Invalid budget address");
	const name = "afterframe-dev-account-guard";
	const args = ["--account-id", account, "--budget-name", name];
	const describe = () => aws("budgets", "describe-budget", ...args).Budget;
	let budget;
	try {
		budget = describe();
	} catch (e) {
		if (!e.message.includes("NotFoundException")) throw e;
		const file = join(safe, `${randomUUID()}.json`);
		const request = JSON.parse(readFileSync("build/dev/budget.json", "utf8"));
		request.AccountId = account;
		for (const n of request.NotificationsWithSubscribers)
			n.Subscribers = [{ SubscriptionType: "EMAIL", Address: contact }];
		writeFileSync(file, JSON.stringify(request), { flag: "wx", mode: 0o600 });
		try {
			aws("budgets", "create-budget", "--cli-input-json", `file://${file}`);
		} finally {
			rmSync(file);
		}
		budget = describe();
	}
	if (
		Number(budget.BudgetLimit.Amount) !== 5 ||
		budget.BudgetLimit.Unit !== "USD" ||
		budget.TimeUnit !== "MONTHLY" ||
		budget.BudgetType !== "COST"
	)
		throw Error("Unexpected budget");
	const { Notifications } = aws(
		"budgets",
		"describe-notifications-for-budget",
		...args,
	);
	for (const threshold of [50, 100]) {
		const n = Notifications.find(
			(n) =>
				n.Threshold === threshold &&
				n.NotificationType === "ACTUAL" &&
				n.ComparisonOperator === "GREATER_THAN" &&
				(n.ThresholdType ?? "PERCENTAGE") === "PERCENTAGE",
		);
		if (!n) throw Error("Notification missing");
		const { Subscribers } = aws(
			"budgets",
			"describe-subscribers-for-notification",
			...args,
			"--notification",
			JSON.stringify(n),
		);
		if (
			!Subscribers.some(
				(s) => s.SubscriptionType === "EMAIL" && s.Address === contact,
			)
		)
			throw Error("Notification destination missing");
	}
	console.log(
		"Verified monthly USD 5 account budget, actual-cost email subscribers at 50% and 100%",
	);
}
