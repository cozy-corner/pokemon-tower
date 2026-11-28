// The clearest English voice on macOS; elsewhere the browser picks one for en-US.
const VOICE_NAME = "Samantha";
const VOICE_WAIT_MS = 1000;

/** Reads text aloud; a new line cuts off the previous one so quick drops do not queue up. */
export function createVoice(muted: boolean): {
	say(text: string): void;
	setMuted(muted: boolean): void;
} {
	const synth =
		typeof speechSynthesis === "undefined" ? undefined : speechSynthesis;
	const findPreferred = () =>
		synth?.getVoices().find((v) => v.name === VOICE_NAME);
	let preferred = findPreferred();
	// Chrome fills the voice list only after page load; speaking before then uses another voice.
	// Some browsers never fill it, so stop waiting after a while and use the default voice.
	let waiting: string | null = null;
	let gaveUp = false;
	const speak = (text: string) => {
		if (!synth) return;
		synth.cancel();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = "en-US";
		// Pushed toward a little girl's voice: the player is five, and no child voice ships with the OS.
		utterance.pitch = 2;
		utterance.rate = 0.85;
		if (preferred) utterance.voice = preferred;
		synth.speak(utterance);
	};
	const flush = () => {
		if (waiting === null) return;
		const text = waiting;
		waiting = null;
		speak(text);
	};
	synth?.addEventListener("voiceschanged", () => {
		preferred = findPreferred();
		flush();
	});
	return {
		say: (text) => {
			if (!synth || muted) return;
			if (!gaveUp && synth.getVoices().length === 0) {
				if (waiting === null) {
					setTimeout(() => {
						gaveUp = true;
						flush();
					}, VOICE_WAIT_MS);
				}
				waiting = text;
				return;
			}
			speak(text);
		},
		setMuted: (m) => {
			muted = m;
			if (!m) return;
			waiting = null;
			synth?.cancel();
		},
	};
}
