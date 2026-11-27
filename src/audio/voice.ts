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
			synth.speak(utterance);
		},
		setMuted: (m) => {
			muted = m;
			if (m) synth?.cancel();
		},
	};
}
