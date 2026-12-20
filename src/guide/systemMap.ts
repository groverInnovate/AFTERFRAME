import { packet } from "./packet";
import "./system.css";

const nodes = [
	[
		"Host browser",
		"Original + Studio",
		"M3 4h26v19H3zM10 28h12m-6-5v5M8 14h3l2-4 4 9 2-5h5",
		"Mark a passage. A worker computes its fingerprint on this device. The original stays local. A separate owner key stays in this tab. The host polls for approved clips with backoff on failures.",
	],
	[
		"Vercel",
		"HTTPS relay",
		"M16 5 30 27H2Z",
		"Vercel serves the app and relays requests. It checks origin, allowed routes, request size and bursts. The API origin token stays server-side. Approved video travels directly to S3.",
	],
	[
		"API Gateway",
		"HTTP API",
		"M10 4H4v24h6M22 4h6v24h-6M14 11l-5 5 5 5m4-10 5 5-5 5",
		"The Mumbai HTTP API throttles traffic at five requests per second with a burst of twelve. It passes coordination calls to Lambda. It never handles video bytes.",
	],
	[
		"Lambda",
		"Coordinator",
		"M7 4h8l9 23h5M4 27l9-18m-4 18 7-13",
		"The coordinator checks the origin token and the caller’s key on each operation. It creates rooms, records consent and signs short-lived S3 URLs for a specific clip.",
	],
	[
		"DynamoDB",
		"Room state",
		"M5 8a11 5 0 1 0 22 0 11 5 0 1 0-22 0v16c0 7 22 7 22 0V8M5 16c0 7 22 7 22 0",
		"One encrypted item stores the fingerprint, hashed keys, consent, expiry and clip references. Conditional revisions protect against conflicting writes. Retried approvals reuse the same contribution.",
	],
	[
		"Guest phone",
		"Local search",
		"M10 2h12q3 0 3 3v22q0 3-3 3H10q-3 0-3-3V5q0-3 3-3M13 6h6m-5 20h4",
		"The invitation carries a guest key in its URL fragment. The browser clears it from the address bar and retrieves the pattern. Selected candidates are searched on this phone.",
	],
	[
		"Amazon S3",
		"Private excerpts",
		"M4 8a12 5 0 1 0 24 0 12 5 0 1 0-24 0l4 18q8 5 16 0l4-18M13 20l2 2 5-5",
		"Public access is blocked. A guest sends only approved MP4 bytes with a checksum and a conditional PUT. The host receives short-lived GET access after validation.",
	],
	[
		"Lambda",
		"Validator",
		"M16 3 28 7v10q0 7-12 13Q4 24 4 17V7ZM10 16l4 4 8-9",
		"A separate read-only function fetches the stored object. It checks SHA-256, byte count, MP4 structure, tags, track count, codecs, timing and dimensions. The coordinator marks the clip ready only on success.",
	],
	[
		"Lambda",
		"Cleanup",
		"M6 9h20M12 8V5h8v3M8 10l2 18h12l2-18M14 14v9m4-9v9",
		"Cleanup reads room state and deletes expired or withdrawn objects, including late uploads. It retains a short tombstone before removing the room. DynamoDB TTL and S3 lifecycle provide backstops.",
	],
	[
		"EventBridge",
		"Every 5 minutes",
		"M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0M16 8v8l6 4",
		"A scheduled rule invokes the cleaner every five minutes. Access expires at the application deadline even when the physical deletion sweep has yet to run.",
	],
] as const;
const ops = [
	[
		"IAM",
		"Each Lambda gets a separate role. The validator can read media. Cleanup can remove objects. The coordinator can sign access and update room state.",
	],
	[
		"CloudWatch",
		"Each Lambda has its own log group with seven-day retention. The app avoids logging recordings, request bodies, guest links and credentials.",
	],
	[
		"CloudFormation",
		"The development stacks provision the artifact bucket, API, functions, private media bucket, table, policies and cleanup schedule. The frontend currently runs on Vercel.",
	],
	[
		"AWS Budgets",
		"An account-wide $5 monthly alert warns at 50% and 100% of actual spend. It cannot stop charges. The app also bounds request length, expiry and contributions.",
	],
	[
		"Artifact S3",
		"The bootstrap bucket holds the packaged Lambda code used by CloudFormation. It is separate from the bucket that stores approved excerpts.",
	],
];
const phases = [
	[
		"Request",
		"The host sends a sound fingerprint and request details through Vercel and API Gateway. Lambda writes the room to DynamoDB.",
		[0, 1, 2, 3, 4],
	],
	[
		"Search",
		"The guest retrieves the pattern through the relay. Matching stays on the phone. The guest can decline without uploading anything.",
		[5, 1, 2, 3, 4],
	],
	[
		"Upload",
		"After consent, Lambda issues a single-object upload grant. The video bypasses the relay and travels from the guest to private S3.",
		[5, 1, 2, 3, 4, 6],
	],
	[
		"Validate",
		"The coordinator invokes a separate validator. It checks the stored MP4 before the coordinator can mark it ready.",
		[3, 7, 6, 4],
	],
	[
		"Playback",
		"The host requests access. Lambda checks the owner key and current permissions. The browser downloads the approved bytes from S3 and verifies their digest.",
		[0, 1, 2, 3, 4, 6],
	],
	[
		"Cleanup",
		"EventBridge triggers the cleaner. It scans DynamoDB and removes expired or withdrawn media from S3. The host can also delete a request directly.",
		[9, 8, 4, 6],
	],
] as const;
const desktop = [
	[100, 95],
	[320, 95],
	[540, 95],
	[760, 95],
	[980, 95],
	[100, 275],
	[540, 275],
	[760, 275],
	[980, 275],
	[980, 423],
];
const mobile = [
	[90, 55],
	[90, 167],
	[90, 302],
	[90, 416],
	[270, 416],
	[270, 55],
	[270, 302],
	[270, 530],
	[90, 530],
	[90, 644],
];
// Exact path endpoints deliberately leave the labels clear. Blue paths are
// the direct object transfers. Orange paths carry requests and permissions.
const links: [number, number, string, string, number[]][] = [
	[0, 1, "M185 95H235", "M90 93V129", [0, 4]],
	[
		5,
		1,
		"M185 253H300Q320 253 320 233V138",
		"M270 93V150Q270 167 253 167H168",
		[1, 2],
	],
	[1, 2, "M405 95H455", "M90 205V264", [0, 1, 2, 4]],
	[2, 3, "M625 95H675", "M90 340V378", [0, 1, 2, 4]],
	[3, 4, "M845 95H895", "M168 416H192", [0, 1, 2, 3, 4]],
	[
		5,
		6,
		"M185 290H455",
		"M310 93V207Q310 214 296 214H229Q215 214 215 230V264",
		[2],
	],
	[3, 7, "M760 138V232", "M168 442L192 510", [3]],
	[7, 6, "M675 275H625", "M326 492H353V332H348", [3]],
	[
		6,
		0,
		"M510 232V195Q510 176 491 176H119Q100 176 100 157V138",
		"M192 302H179V55H168",
		[4],
	],
	[9, 8, "M980 380V318", "M90 606V568", [5]],
	[8, 4, "M980 232V138", "M151 492L192 440", [5]],
	[
		8,
		6,
		"M950 318V345Q950 362 933 362H557Q540 362 540 345V318",
		"M131 492L177 455V325H192",
		[5],
	],
];
export function systemMap(root: HTMLElement) {
	root.innerHTML = `<div class="intro"><h1>Where <i>AWS</i> comes in.</h1><p>Follow a request through Mumbai. Select any service to inspect its job.</p></div>
 <div class="mapBox">
 <div class="routes options">${phases.map(([label], i) => `<button data-route="${i}">${label}</button>`).join("")}<button class="playTrace">Play flow</button></div>
 <div class="network grid"></div>
 <div class="description" role="status"><h2></h2><p></p></div>
 <div class="options ops">${ops.map(([name], i) => `<button data-op="${i}">${name}</button>`).join("")}<button data-to="consent" class="primary">Test consent →</button></div></div>`;
	const box = root.querySelector(".network") as HTMLElement;
	const courier = packet(box);
	const small = matchMedia("(max-width:800px)");
	const $ = (s: string) => root.querySelector(s) as HTMLButtonElement;
	let mode = 0,
		auto = 0;
	function draw() {
		const narrow = small.matches,
			w = narrow ? 360 : 1080,
			h = narrow ? 704 : 484;
		const layout = narrow ? mobile : desktop;
		box.style.aspectRatio = w + "/" + h;
		box.innerHTML = `<svg class="wires" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
 <defs>${["#827c70", "#ffab70", "#82e0ca"].map((c, i) => `<marker id="arrow${i}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7Z" fill="${c}"/></marker>`).join("")}</defs>
 <rect x="${narrow ? 4 : 434}" y="${narrow ? 231 : 6}" width="${narrow ? 352 : 638}" height="${narrow ? 466 : 470}" rx="15" fill="#c67e3410" stroke="#af7948" stroke-dasharray="4 5"/>
 ${links.map((link, i) => `<g data-wire="${i}"><path d="${link[narrow ? 3 : 2]}"/><path class="runner" d="${link[narrow ? 3 : 2]}"/></g>`).join("")}</svg>
 <span class="region mono">AWS · ap-south-1</span>
 <div class="legend mono"><div>Request &amp; state</div><div>Approved MP4</div></div>
 ${nodes
		.map(
			(
				[title, label, path],
				i,
			) => `<button class="service s${i}" data-node="${i}" style="left:${(layout[i][0] * 100) / w}%;top:${(layout[i][1] * 100) / h}%">
 <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${path}"/></svg>
 <span>${title}<small>${label}</small></span></button>`,
		)
		.join("")}`;
		trace(mode);
	}
	function describe(title: string, text: string) {
		$(".description h2").textContent = title;
		$(".description p").textContent = text;
	}
	function highlight(el: HTMLElement | null) {
		for (const b of root.querySelectorAll("[data-node],[data-op],[data-route]"))
			b.setAttribute("aria-pressed", String(el === b));
	}
	function trace(i: number) {
		mode = i;
		const [name, text, lit] = phases[i];
		highlight($(`[data-route="${i}"]`));
		nodes.forEach((_, j) => {
			$(`[data-node="${j}"]`).classList.toggle(
				"lit",
				(lit as readonly number[]).includes(j),
			);
		});
		links.forEach(([, , , , routes], j) => {
			const group = $(`[data-wire="${j}"]`);
			const active = routes.includes(i);
			const color = j === 5 || j === 8 ? 2 : 1;
			group.setAttribute(
				"class",
				active ? (color === 2 ? "media" : "control") : "",
			);
			group.firstElementChild?.setAttribute(
				"marker-end",
				`url(#arrow${active ? color : 0})`,
			);
		});
		describe(name, text);
		courier.send(i);
	}
	function stop() {
		courier.clear();
		clearInterval(auto);
		auto = 0;
		$(".playTrace").textContent = "Play flow";
	}
	root.onclick = (e) => {
		const b = (e.target as HTMLElement).closest("button");
		if (!b) return;
		const { node, route, op } = b.dataset;
		if (b.matches(".playTrace")) {
			if (auto) {
				stop();
				return;
			}
			trace(0);
			b.textContent = "Pause flow";
			auto = window.setInterval(() => {
				if (document.hidden || mode === phases.length - 1) {
					stop();
					return;
				}
				trace(mode + 1);
			}, 5500);
			return;
		}
		stop();
		if (route) trace(+route);
		else if (node || op) {
			highlight(b);
			if (node)
				describe(
					[3, 7, 8].includes(+node) ? nodes[+node][1] : nodes[+node][0],
					nodes[+node][3],
				);
			else if (op) describe(ops[+op][0], ops[+op][1]);
			for (const [j, link] of links.entries()) {
				if (node && (link[0] === +node || link[1] === +node)) {
					const group = $(`[data-wire="${j}"]`);
					const media = j === 5 || j === 8;
					group.setAttribute("class", media ? "media" : "control");
					group.firstElementChild?.setAttribute(
						"marker-end",
						media ? "url(#arrow2)" : "url(#arrow1)",
					);
					continue;
				}
				const g = $(`[data-wire="${j}"]`);
				g.setAttribute("class", "");
				g.firstElementChild?.setAttribute("marker-end", "url(#arrow0)");
			}
			if (small.matches && node)
				$(".description").scrollIntoView({
					block: "nearest",
					behavior: "instant",
				});
			box.querySelectorAll(".lit").forEach((el) => {
				el.classList.remove("lit");
			});
		}
	};
	root.addEventListener("motionchange", () => {
		if (document.body.classList.contains("quiet")) stop();
		else if (root.querySelector('[data-route][aria-pressed="true"]'))
			courier.send(mode);
	});
	draw();
	small.addEventListener("change", draw);
	return () => {
		stop();
		small.removeEventListener("change", draw);
	};
}
