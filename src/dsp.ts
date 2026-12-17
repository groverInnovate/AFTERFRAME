import { describeSound, find } from "./signal";

self.onmessage = ({ data: { pcm, query } }) => {
	try {
		const d = describeSound(pcm);
		self.postMessage(query ? find(query, d) : d);
	} catch (e) {
		self.postMessage({ error: String(e) });
	}
};
