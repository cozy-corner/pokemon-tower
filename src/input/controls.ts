import { VIEW_WIDTH } from "../physics/world";
import { VIEW_HEIGHT } from "../render/renderer";

const KEY_STEP = VIEW_WIDTH / 40;
const SCROLL_STEP = VIEW_HEIGHT / 40;

export function createControls(
	canvas: HTMLCanvasElement,
	buttons: { rotate: HTMLElement; drop: HTMLElement },
	handlers: {
		onMove(x: number): void;
		onNudge(dx: number): void;
		onRotate(): void;
		onDrop(): void;
		onScroll(dy: number): void;
		onReplayName(): void;
		onToggleMute(): void;
	},
	keyTarget: Pick<Window, "addEventListener"> = window,
): void {
	let active: number | null = null;

	const toWorldX = (clientX: number) => {
		const rect = canvas.getBoundingClientRect();
		return ((clientX - rect.left) / rect.width) * VIEW_WIDTH - VIEW_WIDTH / 2;
	};

	const stop = (e: PointerEvent) => {
		if (canvas.hasPointerCapture(e.pointerId)) {
			canvas.releasePointerCapture(e.pointerId);
		}
		active = null;
	};

	canvas.addEventListener("pointerdown", (e) => {
		if (active !== null || e.button !== 0) return;
		active = e.pointerId;
		canvas.setPointerCapture(e.pointerId);
		handlers.onMove(toWorldX(e.clientX));
	});
	canvas.addEventListener("pointermove", (e) => {
		if (e.pointerId !== active) return;
		handlers.onMove(toWorldX(e.clientX));
	});
	canvas.addEventListener("pointerup", (e) => {
		if (e.pointerId !== active) return;
		stop(e);
	});
	canvas.addEventListener("pointercancel", (e) => {
		if (e.pointerId !== active) return;
		stop(e);
	});
	// Held keys repeat through the OS key repeat, so no timer is needed.
	keyTarget.addEventListener("keydown", (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		// A focused button already activates on Space and Enter; handling both would act twice.
		if (
			(e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter") &&
			(e.target as HTMLElement | null)?.tagName === "BUTTON"
		)
			return;
		// `code`, not `key`: stays put under Caps Lock, Shift and an IME.
		switch (e.code) {
			case "KeyH":
			case "ArrowLeft":
				handlers.onNudge(-KEY_STEP);
				break;
			case "KeyL":
			case "ArrowRight":
				handlers.onNudge(KEY_STEP);
				break;
			case "KeyK":
			case "ArrowUp":
			case "Space":
				if (!e.repeat) handlers.onRotate();
				break;
			case "KeyJ":
			case "ArrowDown":
			case "Enter":
			case "NumpadEnter":
				if (!e.repeat) handlers.onDrop();
				break;
			case "KeyD":
				handlers.onScroll(SCROLL_STEP);
				break;
			case "KeyU":
				handlers.onScroll(-SCROLL_STEP);
				break;
			case "KeyV":
				if (!e.repeat) handlers.onReplayName();
				break;
			case "KeyM":
				if (!e.repeat) handlers.onToggleMute();
				break;
			default:
				return;
		}
		e.preventDefault();
	});
	buttons.rotate.addEventListener("click", () => handlers.onRotate());
	buttons.drop.addEventListener("click", () => handlers.onDrop());
}
