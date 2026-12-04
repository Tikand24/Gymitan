/**
 * Controlador de gesto swipe horizontal táctil para tarjetas de ejercicios.
 * - Deslizar a la derecha (→): añadir a la rutina activa.
 * - Deslizar a la izquierda (←): quitar de la rutina activa.
 * Diseñado para convivir con scroll vertical nativo (`touch-action: pan-y`)
 * y suprimir el click sintético tras un swipe para no abrir el modal.
 */

export interface SwipeCallbacks {
	onSwipeRight: () => void;
	onSwipeLeft: () => void;
}

const DEADZONE_PX = 10;
const THRESHOLD_PX = 72;
const MAX_OFFSET_PX = 108;
const CLICK_SUPPRESS_MS = 350;

function dampOffset(dx: number): number {
	const sign = Math.sign(dx);
	const abs = Math.abs(dx);
	const effective = abs <= THRESHOLD_PX ? abs : THRESHOLD_PX + (abs - THRESHOLD_PX) * 0.35;
	return sign * Math.min(effective, MAX_OFFSET_PX);
}

/** Indica si un click reciente sobre la fila debe ignorarse por haber terminado un swipe. */
export function isSwipeClickSuppressed(rowEl: HTMLElement): boolean {
	const until = Number(rowEl.dataset.swipeSuppressedUntil ?? '0');
	return Date.now() < until;
}

/**
 * Conecta el gesto swipe horizontal táctil sobre una fila de ejercicio.
 * Devuelve una función de limpieza para remover los listeners si se desmonta.
 */
export function attachHorizontalSwipe(
	rowEl: HTMLElement,
	cardEl: HTMLElement,
	callbacks: SwipeCallbacks,
): () => void {
	let activePointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	let lastDx = 0;
	let mode: 'idle' | 'pending' | 'swipe' | 'scroll' = 'idle';

	function resetVisualState(): void {
		cardEl.style.transition = '';
		cardEl.style.transform = '';
		delete rowEl.dataset.swiping;
		delete rowEl.dataset.swipeDir;
		delete rowEl.dataset.swipeReady;
	}

	function finishGesture(shouldTrigger: boolean, pointerId: number): void {
		if (activePointerId !== pointerId) return;

		if (mode === 'swipe') {
			rowEl.dataset.swipeSuppressedUntil = String(Date.now() + CLICK_SUPPRESS_MS);

			if (shouldTrigger) {
				if (lastDx >= THRESHOLD_PX) {
					navigator.vibrate?.(12);
					callbacks.onSwipeRight();
				} else if (lastDx <= -THRESHOLD_PX) {
					navigator.vibrate?.(12);
					callbacks.onSwipeLeft();
				}
			}

			resetVisualState();
		}

		try {
			if (cardEl.hasPointerCapture?.(pointerId)) {
				cardEl.releasePointerCapture(pointerId);
			}
		} catch {
			// Ignorar si el puntero ya no está capturado
		}

		activePointerId = null;
		mode = 'idle';
		lastDx = 0;
	}

	function onPointerDown(e: PointerEvent): void {
		if (e.pointerType !== 'touch' || !e.isPrimary) return;
		if (activePointerId !== null) return;

		activePointerId = e.pointerId;
		startX = e.clientX;
		startY = e.clientY;
		lastDx = 0;
		mode = 'pending';
	}

	function onPointerMove(e: PointerEvent): void {
		if (e.pointerId !== activePointerId || mode === 'idle' || mode === 'scroll') return;

		const dx = e.clientX - startX;
		const dy = e.clientY - startY;

		if (mode === 'pending') {
			if (Math.abs(dx) < DEADZONE_PX && Math.abs(dy) < DEADZONE_PX) return;

			if (Math.abs(dx) > Math.abs(dy)) {
				mode = 'swipe';
				rowEl.dataset.swiping = 'true';
				cardEl.style.transition = 'none';
				try {
					cardEl.setPointerCapture?.(e.pointerId);
				} catch {
					// Algunos navegadores móviles pueden rechazar la captura
				}
			} else {
				mode = 'scroll';
				return;
			}
		}

		lastDx = dx;
		const tx = dampOffset(dx);
		cardEl.style.transform = `translate3d(${tx}px, 0, 0)`;

		if (tx > 8) {
			rowEl.dataset.swipeDir = 'right';
		} else if (tx < -8) {
			rowEl.dataset.swipeDir = 'left';
		} else {
			delete rowEl.dataset.swipeDir;
		}

		if (dx >= THRESHOLD_PX) {
			rowEl.dataset.swipeReady = 'right';
		} else if (dx <= -THRESHOLD_PX) {
			rowEl.dataset.swipeReady = 'left';
		} else {
			delete rowEl.dataset.swipeReady;
		}
	}

	function onPointerUp(e: PointerEvent): void {
		finishGesture(true, e.pointerId);
	}

	function onPointerCancel(e: PointerEvent): void {
		finishGesture(false, e.pointerId);
	}

	cardEl.addEventListener('pointerdown', onPointerDown);
	cardEl.addEventListener('pointermove', onPointerMove);
	cardEl.addEventListener('pointerup', onPointerUp);
	cardEl.addEventListener('pointercancel', onPointerCancel);

	return () => {
		cardEl.removeEventListener('pointerdown', onPointerDown);
		cardEl.removeEventListener('pointermove', onPointerMove);
		cardEl.removeEventListener('pointerup', onPointerUp);
		cardEl.removeEventListener('pointercancel', onPointerCancel);
	};
}
