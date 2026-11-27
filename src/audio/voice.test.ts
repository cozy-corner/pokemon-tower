import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVoice } from "./voice";

class FakeUtterance {
	lang = "";
	pitch = 1;
	rate = 1;
	voice: { name: string } | null = null;
	constructor(public text: string) {}
}

class FakeSynthesis {
	spoken: FakeUtterance[] = [];
	cancels = 0;
	voices: { name: string }[] = [];
	getVoices() {
		return this.voices;
	}
	speak(u: FakeUtterance) {
		this.spoken.push(u);
	}
	cancel() {
		this.cancels++;
	}
}

describe("createVoice", () => {
	let synth: FakeSynthesis;
	beforeEach(() => {
		synth = new FakeSynthesis();
		vi.stubGlobal("speechSynthesis", synth);
		vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
	});
	afterEach(() => vi.unstubAllGlobals());

	it("speaks in English", () => {
		createVoice(false).say("pikachu");
		expect(synth.spoken.map((u) => [u.text, u.lang])).toEqual([
			["pikachu", "en-US"],
		]);
	});
	it("sounds like a little girl", () => {
		createVoice(false).say("pikachu");
		expect(synth.spoken[0].pitch).toBe(1.7);
		expect(synth.spoken[0].rate).toBe(1.1);
	});
	it("prefers Samantha when installed", () => {
		synth.voices = [{ name: "Albert" }, { name: "Samantha" }];
		createVoice(false).say("pikachu");
		expect(synth.spoken[0].voice?.name).toBe("Samantha");
	});
	it("leaves the voice to the browser without Samantha", () => {
		synth.voices = [{ name: "Albert" }];
		createVoice(false).say("pikachu");
		expect(synth.spoken[0].voice).toBeNull();
	});
	it("cuts off the previous name", () => {
		const voice = createVoice(false);
		voice.say("pikachu");
		voice.say("eevee");
		expect(synth.cancels).toBe(2);
		expect(synth.spoken.map((u) => u.text)).toEqual(["pikachu", "eevee"]);
	});
	it("stays silent while muted", () => {
		createVoice(true).say("pikachu");
		expect(synth.spoken).toEqual([]);
	});
	it("stops speaking when muted", () => {
		const voice = createVoice(false);
		voice.say("pikachu");
		voice.setMuted(true);
		expect(synth.cancels).toBe(2);
		voice.say("eevee");
		voice.setMuted(false);
		voice.say("ditto");
		expect(synth.spoken.map((u) => u.text)).toEqual(["pikachu", "ditto"]);
	});
	it("does nothing without speech support", () => {
		vi.stubGlobal("speechSynthesis", undefined);
		const voice = createVoice(false);
		expect(() => {
			voice.say("pikachu");
			voice.setMuted(true);
		}).not.toThrow();
	});
});
