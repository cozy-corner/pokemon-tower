import exclusions from "../data/exclusions.json";
import names from "../data/names.json";
import { startBgmOnFirstGesture } from "./audio/bgm";
import { createVoice } from "./audio/voice";
import { createGame, TRANSFORMERS } from "./game/game";
import type { Shape } from "./geometry/types";
import { createControls } from "./input/controls";
import { createWorld } from "./physics/world";
import { createRenderer, isReady } from "./render/renderer";

type Shapes = Record<string, Shape>;

const STEP_S = 1 / 60;
// After a long stall (hidden tab) drop the backlog instead of fast-forwarding.
const MAX_STEPS_PER_FRAME = 5;
const RECORD_KEY = "pokemon-tower.best";
const MUTE_KEY = "pokemon-tower.muted";

const el = (id: string) => {
	const node = document.getElementById(id);
	if (!node) throw new Error(`#${id} missing`);
	return node;
};
const canvas = el("game") as HTMLCanvasElement;
const shapes: Shapes = await (await fetch("/shapes.json")).json();

type Best = { count: number; height: number };
const loadBest = (): Best => {
	try {
		const saved = JSON.parse(localStorage.getItem(RECORD_KEY) ?? "null");
		// localStorage is user-editable; a bad shape would put NaN on the HUD every frame.
		if (Number.isFinite(saved?.count) && Number.isFinite(saved?.height)) {
			return { count: saved.count, height: saved.height };
		}
	} catch {}
	return { count: 0, height: 0 };
};
const saveBest = (best: Best) => {
	try {
		localStorage.setItem(RECORD_KEY, JSON.stringify(best));
	} catch {}
};

const loadMuted = (): boolean => {
	try {
		return localStorage.getItem(MUTE_KEY) === "1";
	} catch {
		return false;
	}
};
const saveMuted = (muted: boolean) => {
	try {
		localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
	} catch {}
};

const sprites = new Map<string, HTMLImageElement>();
const world = createWorld();
const game = createGame({
	world,
	names,
	excluded: new Set(exclusions),
	polygonsOf: (name) => shapes[name].polygons,
	rand: Math.random,
	transformers: TRANSFORMERS,
});

const ensureSprite = (name: string) => {
	if (sprites.has(name)) return;
	const img = new Image();
	img.onerror = () => {
		sprites.delete(name);
		game.reportBroken(name);
	};
	img.src = `/sprites/${name}.svg`;
	sprites.set(name, img);
};
// A transform is rolled at spawn, too late to fetch its sprite before the drop.
for (const name of TRANSFORMERS) ensureSprite(name);

const best = loadBest();
let shown = "";
let shownPiece = "";
const displayName = (id: string) => id.replaceAll("-", " ");
const updateLabel = () => {
	const held = game.held;
	if (!held) return;
	const key = `${game.pieceNumber}.${held.id}`;
	if (key === shownPiece) return;
	shownPiece = key;
	el("piece-no").textContent = String(game.pieceNumber);
	const name = displayName(held.id);
	el("piece-name").textContent = name;
	voice.say(name);
};
const updateHud = () => {
	updateLabel();
	const h = game.heightM;
	if (game.stackedCount > best.count || h > best.height) {
		best.count = Math.max(best.count, game.stackedCount);
		best.height = Math.max(best.height, h);
		saveBest(best);
	}
	const key = `${game.stackedCount}/${h.toFixed(1)}`;
	if (key === shown) return;
	shown = key;
	el("count").textContent = String(game.stackedCount);
	el("height").textContent = h.toFixed(1);
	el("best-count").textContent = String(best.count);
	el("best-height").textContent = best.height.toFixed(1);
};

const renderer = createRenderer(canvas, sprites, (name) => shapes[name].size);
createControls(
	canvas,
	{ rotate: el("rotate"), drop: el("drop") },
	{
		onMove: (x) => game.move(x),
		onNudge: (dx) => game.nudge(dx),
		onRotate: () => game.rotate(),
		onDrop: () => {
			// An invisible piece would stay on the tower.
			const held = game.held;
			if (!held) return;
			const into = game.transformsInto;
			// The wave shows the held sprite first, so both must be loaded.
			for (const name of [held.id, into ?? held.id]) {
				const img = sprites.get(name);
				if (!img || !isReady(img)) return;
			}
			game.drop();
			if (!into) return;
			renderer.transform(into, held.id);
			el("piece-name").textContent = displayName(into);
		},
		onScroll: (dy) => renderer.scroll(dy),
		onReplayName: () => {
			const held = game.held;
			if (held) voice.say(displayName(held.id));
		},
		onToggleMute: () => toggleMute(),
	},
);
let last: number | null = null;
let acc = 0;
const frame = (now: number) => {
	acc += last === null ? 0 : (now - last) / 1000;
	last = now;
	acc = Math.min(acc, MAX_STEPS_PER_FRAME * STEP_S);
	for (; acc >= STEP_S; acc -= STEP_S) game.step(STEP_S);
	if (game.held) ensureSprite(game.held.id);
	ensureSprite(game.upcoming);
	updateHud();
	renderer.draw(game.pieces(), game.held);
	requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
let muted = loadMuted();
const bgm = startBgmOnFirstGesture(Math.random, muted);
const voice = createVoice(muted);
const muteButton = el("mute");
muteButton.setAttribute("aria-pressed", String(muted));
// A clicked button keeps focus, and Space/Enter on it would then toggle mute instead of rotating/dropping.
muteButton.addEventListener("pointerdown", (e) => e.preventDefault());
const toggleMute = () => {
	muted = !muted;
	bgm.setMuted(muted);
	voice.setMuted(muted);
	muteButton.setAttribute("aria-pressed", String(muted));
	saveMuted(muted);
};
muteButton.addEventListener("click", toggleMute);
