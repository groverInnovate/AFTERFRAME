// Local vocabulary for observable events and user-authored labels only.
const aliases = new Map<string, string>();
for (const group of [
	["obstruction", "obstructed", "blocked", "blocking", "occluded", "occlusion"],
	["motion", "movement", "moving", "shake", "shaking", "shaky"],
	["sound", "audio", "noise", "noisy"],
	["clipped", "clipping", "distorted", "distortion"],
	["detail", "blurry", "blur", "unfocused"],
	["change", "changed", "switch", "switched", "cut"],
	["loud", "louder", "loudest"],
	["reaction", "reactions", "reacted", "reacting"],
	["audience", "crowd", "spectators"],
])
	for (const word of group) aliases.set(word, group[0]);
const ignore = new Set(
	"a an the my was is who which what where show me when did find for of video camera captured filmed recorded got view moment at in this that".split(
		" ",
	),
);
function words(value: string) {
	return (
		value
			.normalize("NFKC")
			.toLowerCase()
			.replace(/['’]s\b/g, "")
			.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
	).map((v) => aliases.get(v) ?? v);
}
export function matchesCue(query: string, label: string) {
	if (!query.trim()) return true;
	const terms = words(query).filter((v) => !ignore.has(v));
	const text = words(label);
	return (
		terms.length > 0 &&
		terms.every((term) =>
			text.some(
				(token) =>
					token === term || (term.length >= 3 && token.startsWith(term)),
			),
		)
	);
}
