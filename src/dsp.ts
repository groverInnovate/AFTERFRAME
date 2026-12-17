import { describeSound, find } from "./signal";

self.onmessage = ({ data: { pcm, query } }) => {
	try {
		const d = describeSound(pcm);
		if (query) {
			const { decision, offsetUs, score } = find(query, d);
			self.postMessage({ decision, offsetUs, score });
		} else self.postMessage(d, { transfer: [d.buffer] });
	} catch (e) {
		self.postMessage({ error: String(e) });
	}
};
