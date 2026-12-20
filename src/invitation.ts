import qrcode from "qrcode-generator";

export function canScan(origin: string) {
	const { protocol, hostname } = new URL(origin);
	return (
		protocol === "https:" &&
		!/^(?:localhost\.?|.*\.localhost\.?|127\..*|0\.0\.0\.0|\[::1\])$/i.test(
			hostname,
		)
	);
}

// Keep the entire invitation, including the guest secret, inside this page.
export function inviteImage(link: string) {
	const code = qrcode(0, "M");
	code.addData(link);
	code.make();
	const margin = 4,
		cell = 6,
		n = code.getModuleCount(),
		size = (n + margin * 2) * cell;
	const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
	for (let y = 0; y < n; y++) {
		for (let x = 0; x < n; x++) {
			if (!code.isDark(y, x)) continue;
			for (let v = 0; v < cell; v++) {
				let offset =
					(((y + margin) * cell + v) * size + (x + margin) * cell) * 4;
				for (let u = 0; u < cell; u++, offset += 4)
					pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 0;
			}
		}
	}
	return { size, pixels };
}

export function showInvite(container: HTMLElement, link: string) {
	const { size, pixels } = inviteImage(link);
	const qr = document.createElement("canvas");
	qr.width = qr.height = size;
	qr.setAttribute("role", "img");
	qr.ariaLabel =
		"Guest invitation QR code. Use Copy link for the same invitation.";
	qr.getContext("2d")?.putImageData(new ImageData(pixels, size, size), 0, 0);
	container.append(qr);
}
