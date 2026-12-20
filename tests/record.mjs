import { chromium } from "playwright";
import { pair } from "./pair.mjs";

const b = await chromium.launch({ channel: "chrome" });
const size = { width: 390, height: 844 };
const p = await b.newPage({
	viewport: size,
	recordVideo: { dir: "test-results", size },
});
try {
	p.setDefaultTimeout(8000);
	await p.goto(process.env.AF_URL || "http://localhost:4173");
	await p.waitForTimeout(1200);
	await pair(p, "fixtures/garba-");
	await p.waitForSelector("#two:enabled");
	await p.waitForTimeout(700);
	const f = await p.locator("figure").boundingBox();
	await p.mouse.move(f.x + 3, f.y + 64);
	await p.mouse.down();
	for (let i = 0; i <= 40; i++) {
		await p.mouse.move(f.x + (f.width * i) / 40, f.y + 64);
		await p.waitForTimeout(30);
	}
	await p.mouse.up();
	await p.click("#play");
	await p.waitForTimeout(2200);
	await p.click("#play");
	await p.click('a[href="/"]');
	await p.locator("#host").setInputFiles("public/house.mp4");
	await p.waitForSelector("#local");
	await p.waitForTimeout(1400);
	await p.click("#local");
	await p.waitForTimeout(1100);
	await p.locator("#guest").setInputFiles("public/guard.mp4");
	await p.getByText(/No matching sound/).waitFor();
	await p.waitForTimeout(1800);
	await p.locator("#guest").setInputFiles("public/stage.mp4");
	await p.click("#play");
	await p.waitForTimeout(3800);
	await p.click("#two");
	await p.waitForTimeout(2800);
	await p.close();
	await p.video().saveAs("build/walkthrough.webm");
} finally {
	await b.close();
}
