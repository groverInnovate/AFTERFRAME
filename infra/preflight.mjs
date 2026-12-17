// Probe both services before any budget or stack changes.
export function checkServices(aws, dir) {
	const failures = [];
	try {
		for (const file of ["bootstrap", "stack"])
			aws(
				"cloudformation",
				"validate-template",
				"--template-body",
				`file://${dir}/${file}.json`,
			);
	} catch (error) {
		failures.push(error.message);
	}
	try {
		const limit = aws("lambda", "get-account-settings").AccountLimit
			?.UnreservedConcurrentExecutions;
		if (!Number.isInteger(limit) || limit < 3)
			throw Error("Insufficient or unknown Lambda concurrency");
	} catch (error) {
		failures.push(error.message);
	}
	if (failures.length) throw Error(failures.join("\n"));
}
