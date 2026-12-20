// Optional original instrumental bed. The phrase keeps playing through the obstruction.
const score = (() => {
	let ctx,
		bus,
		beat = 0,
		tick = 0,
		next = 0,
		gain = 0;
	function note(when, freq, duration, level, low = false) {
		const env = ctx.createGain();
		env.gain.setValueAtTime(0.0001, when);
		env.gain.exponentialRampToValueAtTime(level, when + 0.009);
		env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
		env.connect(bus);
		for (const [ratio, amp] of low
			? [
					[1, 1],
					[2.02, 0.24],
				]
			: [
					[1, 1],
					[2.001, 0.31],
					[3.008, 0.14],
					[4.012, 0.048],
				]) {
			const tone = ctx.createOscillator(),
				weight = ctx.createGain();
			weight.gain.value = amp;
			tone.frequency.setValueAtTime(freq * ratio * (low ? 1.47 : 1.004), when);
			tone.frequency.exponentialRampToValueAtTime(
				freq * ratio,
				when + (low ? 0.075 : 0.038),
			);
			tone.connect(weight).connect(env);
			tone.start(when);
			tone.stop(when + duration + 0.03);
		}
	}
	const tune = [
		0,
		null,
		7,
		9,
		12,
		null,
		9,
		null,
		7,
		4,
		null,
		2,
		4,
		null,
		null,
		null,
		7,
		null,
		9,
		12,
		14,
		16,
		null,
		14,
		12,
		null,
		9,
		7,
		4,
		2,
		null,
		null,
	];
	function pulse() {
		while (next < ctx.currentTime + 0.13) {
			const k = beat % 16,
				key = tune[beat % 32];
			if (k % 8 === 0) note(next, k ? 146.83 : 110, 2.8, 0.21);
			if (key !== null)
				note(next, 293.66 * 2 ** (key / 12), 1.36, k % 2 ? 0.12 : 0.19);
			if (gain > 0.08) {
				if ([0, 6, 8, 11].includes(k)) note(next, 83, 0.34, 0.41, true);
				if ([3, 4, 7, 10, 12, 15].includes(k))
					note(next, 214, 0.18, 0.18, true);
			}
			next += 0.2857;
			beat++;
		}
	}
	function scene(i) {
		gain =
			[
				0.076, 0.128, 0.128, 0.085, 0.155, 0.063, 0.042, 0.11, 0.085, 0.065,
				0.052, 0.042,
			][i] ?? 0.05;
		if (tick) bus.gain.setTargetAtTime(gain, ctx.currentTime, 0.24);
	}
	function toggle(i) {
		if (tick) {
			clearInterval(tick);
			tick = 0;
			bus.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
			return;
		}
		if (!ctx) {
			ctx = new AudioContext();
			bus = ctx.createGain();
			bus.gain.value = 0;
			bus.connect(ctx.destination);
			const delay = ctx.createDelay(),
				mix = ctx.createGain();
			delay.delayTime.value = 0.42855;
			mix.gain.value = 0.23;
			bus.connect(delay).connect(mix).connect(ctx.destination);
		}
		void ctx.resume();
		beat = 0;
		next = ctx.currentTime + 0.03;
		tick = setInterval(pulse, 50);
		scene(i);
		pulse();
	}
	return {
		toggle,
		scene,
		get on() {
			return !!tick;
		},
	};
})();
