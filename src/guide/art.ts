export const repeat = (n: number, fn: (i: number) => string) =>
	Array.from({ length: n }, (_, i) => fn(i)).join("");
// Draw each phone as a little theatre, with parallax layers and festoon lights.
function skies() {
	return `${["#ff984b", "#79d8cd"].map((c, i) => `<radialGradient id="sky${i ? "b" : "a"}"><stop stop-color="#ffedb6"/><stop offset=".54" stop-color="${c}"/><stop offset="1" stop-color="${i ? "#18393d" : "#6a291a"}"/></radialGradient>`).join("")}`;
}
function wedding(b: boolean) {
	const tone = b ? "#91e6d0" : "#ffab72";
	return ` <circle cx="${b ? 62 : 96}" cy="141" r="52" fill="${tone}" opacity=".45"/>
 ${repeat(4, (i) => `<path d="M${i * 56 - 32} 238v-105q27-51 54 0v105" fill="none" stroke="${tone}" opacity=".36" stroke-width="3"/>`)}
 <path d="M13 202V81 Q32 84 32 65 Q51 67 54 52 Q73 52 84 36 Q95 52 114 52 Q117 67 136 65 Q136 84 155 81 V202" fill="none" stroke="${tone}" stroke-width="5" opacity=".6"/>
 ${repeat(3, (j) => `<g transform="translate(0 ${-6 + j * 33}) rotate(${j % 2 ? 10 : -12} 84 70)"><path d="M0 32Q84 86 168 32" stroke="#251e12" fill="none"/>${repeat(14, (k) => `<circle class="bulb" cx="${k * 13}" cy="${36 + 27 * (1 - ((k * 13 - 84) / 84) ** 2)}" r="1.9" fill="#fff8c5"/>`)}</g>`)}
 <g class="dancers" fill="#21201c" transform="translate(${b ? -2 : 11} 0)">
 <circle cx="71" cy="151" r="10"/><path d="M61 149q-1-13 13-10l9 5-3 5Q70 144 61 149" fill="#fff0ce"/>
 <path d="M61 164Q67 156 79 163L89 209H54Z"/><path d="M67 205l-8 28m18-28 14 26m-24-59-16-11-8-23m31 32 15-15 6-24" fill="none" stroke="#21201c" stroke-width="8" stroke-linecap="round"/>
 <path d="m62 165 15 17 1-18" stroke="${tone}" fill="none" stroke-width="2"/>
 <circle cx="118" cy="169" r="8"/><path d="M112 177q10-5 14 3l19 48-56-2Z"/><path d="m116 183-11-11-5-18m20 30 11-7 7-18" fill="none" stroke="#21201c" stroke-width="6" stroke-linecap="round"/>
 <path d="M100 215q14 7 40 3" fill="none" stroke="${tone}" stroke-width="2"/>
 </g>
 ${repeat(9, (i) => `<circle cx="${i * 24 - 11}" cy="${240 + 12 * Math.sin(i * 1.4)}" r="20" fill="#151512"/>`)}
 <path d="M0 245h170v52H0Z" fill="#151512"/>
 ${b ? "" : '<g class="obstacle" fill="#100f0f"><ellipse cx="55" cy="173" rx="48" ry="58"/><path d="M-40 315Q-34 201 48 209q90 0 95 112Z"/></g>'}
`;
}
export function comparison() {
	return `<svg class="comparison" viewBox="0 0 348 217" role="img" aria-label="Original and planned edit at the same instant">
 <defs>${skies()}${["a", "b"].map((id, i) => `<g id="angle-${id}"><rect width="168" height="300" fill="url(#sky${id})"/>${wedding(i === 1)}</g>`).join("")}
 <clipPath id="frame"><rect width="168" height="217" rx="12"/></clipPath></defs>
 <g clip-path="url(#frame)"><use href="#angle-a" y="-47"/></g>
 <g transform="translate(180 0)" clip-path="url(#frame)"><use id="selected" href="#angle-b" y="-47"/></g></svg>`;
}
function phone(b: boolean) {
	const tone = b ? "#91e6d0" : "#ffab72";
	const id = b ? "b" : "a";
	const tile = `<g transform="translate(${b ? 963 : 71} 25) rotate(${b ? 8 : -8} 83 150)">
 <rect x="-7" y="3" width="170" height="301" rx="27" fill="#272622" stroke="${tone}" stroke-opacity=".5"/>
 <rect width="168" height="300" rx="26" fill="#0c0d0c" stroke="${tone}" stroke-width="1.8"/>
 <rect x="7" y="7" width="154" height="286" rx="20" fill="url(#sky${id})"/>
 <clipPath id="inside${id}"><rect x="7" y="7" width="154" height="286" rx="20"/></clipPath>
 <g clip-path="url(#inside${id})">
 ${wedding(b)}
 </g>
 <path d="M20 59V43h16m95 0h16v16M20 206v16h16m95 0h16v-16" fill="none" stroke="#fff5de" opacity=".8"/>
 <rect x="59" y="10" width="50" height="11" rx="6" fill="#121211"/>
 <circle cx="84" cy="264" r="15" stroke="#fff1df" fill="none"/><rect x="77" y="257" width="14" height="14" rx="3" fill="${tone}"/>
 </g>`;
	return tile;
}
export function opening() {
	return `<svg class="theatre" role="img" aria-label="Two phones see the same dance. The left view is blocked. Their sound waves meet at a common instant." viewBox="0 0 1200 360">
 <defs>${skies()}
 <radialGradient id="light"><stop stop-color="#ff9944" stop-opacity=".19"/><stop offset="1" stop-color="#ff9944" stop-opacity="0"/></radialGradient></defs>
 <ellipse cx="600" cy="180" rx="580" ry="186" fill="url(#light)"/>
 ${repeat(4, (i) => `<circle cx="600" cy="180" r="${66 + i * 34}" fill="none" stroke="#ffdcad" stroke-opacity=".18" stroke-dasharray="${i === 3 ? "1 5" : "none"}"/>`)}
 <g class="dial">${repeat(120, (i) => `<path d="M600 42v${i % 10 === 0 ? 13 : 4}" stroke="#ffe4c8" opacity="${i % 5 ? 0.38 : 0.8}" transform="rotate(${i * 3} 600 180)"/>`)}</g>
 ${["#ff985a", "#7ee1cc"]
		.map(
			(
				color,
				i,
			) => `<g transform="${i ? "translate(1200 0) scale(-1 1)" : ""}" stroke="${color}" fill="none">
 ${repeat(25, (j) => `<path class="strand" opacity="${0.12 + 0.32 * (j / 25)}" stroke-width="1.1" d="M209 ${170 + j * 0.75} C 328 ${-72 + j * 13} 341 ${397 - j * 9} 439 ${180 + j - 15} S506 ${93 + j * 8} 584 180"/>`)}
 ${repeat(85, (k) => {
		const height =
			(7 +
				49 * Math.exp(-((k - 29) ** 2) / 160) +
				36 * Math.exp(-((k - 56) ** 2) / 48)) *
			(0.67 + 0.3 * Math.sin(k * 1.27));
		return `<path class="beat" stroke-width="2" d="M${231 + k * 4} ${180 - height}v${height * 2}"/>`;
 })}
 </g>`,
		)
		.join("")}
 <path d="M600 37v286" stroke="#ffddae" stroke-dasharray="2 5"/>
 <circle cx="600" cy="180" r="34" fill="#1b1814" stroke="#ffe1bb"/>
 <path stroke="#ffcc98" stroke-width="3" stroke-linecap="round" d="M582 176v8m6-13v18m6-12v6m6-20v34m6-24v14m6-17v20m6-15v10"/>
 ${phone(false)}${phone(true)}</svg>`;
}
