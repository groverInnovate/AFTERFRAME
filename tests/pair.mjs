export async function pair(p, source = "public/") {
	await p.locator("#host").setInputFiles(source + "house.mp4");
	await p.click("#local");
	await p.locator("#guest").setInputFiles(source + "stage.mp4");
	await p.waitForSelector("#two:enabled");
}
