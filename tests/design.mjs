import { chromium } from "playwright";

const b = await chromium.launch({ channel: "chrome" });
for (const mode of ["", "?tap"]) {
	const p = await b.newPage({ viewport: { width: 360, height: 740 } });
	await p.goto(`http://localhost:5173/prototype.html${mode}`);
	if ((await p.locator("b").textContent()) !== "♟") throw Error("encoding");
	await p.keyboard.press("Tab");
	if (mode) await p.keyboard.press("Tab");
	await p.keyboard.press(mode ? "Enter" : "End");
	await p.waitForTimeout(300);
	if (
		(await p.locator("i").evaluate((e) => e.getBoundingClientRect().left)) < 340
	)
		throw Error("blocked");
	await p.screenshot({
		path: `output/playwright/${mode ? "tap" : "wipe"}.png`,
	});
}
await b.close();
