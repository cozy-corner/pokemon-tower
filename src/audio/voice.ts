// The clearest English voice on macOS; elsewhere the browser picks one for en-US.
const VOICE_NAME = "Samantha";

/** Reads text aloud; a new line cuts off the previous one so quick drops do not queue up. */
export function createVoice(muted: boolean): {
	say(text: string): void;
	setMuted(muted: boolean): void;
} {
	const synth =
		typeof speechSynthesis === "undefined" ? undefined : speechSynthesis;
	return {
		say: (text) => {
			if (!synth || muted) return;
			synth.cancel();
			const utterance = new SpeechSynthesisUtterance(text);
			utterance.lang = "en-US";
			// Pushed toward a little girl's voice: the player is five, and no child voice ships with the OS.
			utterance.pitch = 1.7;
			utterance.rate = 1.1;
			// Looked up per call: Chrome fills the voice list only after page load.
			const preferred = synth.getVoices().find((v) => v.name === VOICE_NAME);
			if (preferred) utterance.voice = preferred;
			synth.speak(utterance);
		},
		setMuted: (m) => {
			muted = m;
			if (m) synth?.cancel();
		},
	};
}
