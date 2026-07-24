import * as THREE from 'three';

export interface InteractionCallbacks {
	/** Tap sobre un músculo (o null si se tocó el vacío → deseleccionar) */
	onSelect(id: string | null): void;
	/** Hover de ratón (solo desktop; en táctil no existe) */
	onHover?(id: string | null): void;
}

/**
 * Tolerancias del tap táctil: un toque cuenta como selección solo si el dedo
 * se movió menos de TAP_MAX_DIST px y duró menos de TAP_MAX_MS ms. Cualquier
 * segundo dedo (pinch-zoom) cancela el gesto. Así se evitan falsos positivos
 * al rotar, hacer zoom o desplazarse por la escena.
 */
const TAP_MAX_DIST = 12;
const TAP_MAX_MS = 500;

/**
 * Conecta eventos táctiles (touchstart/touchend) y de ratón con raycasting
 * sobre los hitboxes musculares. OrbitControls gestiona rotación/zoom; aquí
 * solo detectamos taps. Devuelve función de desconexión.
 */
export function attachInteractions(
	domElement: HTMLElement,
	camera: THREE.Camera,
	targets: THREE.Mesh[],
	callbacks: InteractionCallbacks,
): () => void {
	const raycaster = new THREE.Raycaster();
	const pointer = new THREE.Vector2();

	let startX = 0;
	let startY = 0;
	let startTime = 0;
	let tracking = false;
	let multiTouch = false;

	function pick(clientX: number, clientY: number): string | null {
		const rect = domElement.getBoundingClientRect();
		pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const hits = raycaster.intersectObjects(targets, false);
		return hits.length > 0 ? (hits[0].object.userData.muscleId as string) : null;
	}

	function isValidTap(endX: number, endY: number): boolean {
		const dist = Math.hypot(endX - startX, endY - startY);
		const elapsed = performance.now() - startTime;
		return dist <= TAP_MAX_DIST && elapsed <= TAP_MAX_MS;
	}

	// ---------------- Táctil ----------------

	function onTouchStart(e: TouchEvent): void {
		if (e.touches.length > 1) {
			// Segundo dedo → gesto de zoom/rotación, no es un tap
			multiTouch = true;
			tracking = false;
			return;
		}
		multiTouch = false;
		tracking = true;
		startX = e.touches[0].clientX;
		startY = e.touches[0].clientY;
		startTime = performance.now();
	}

	function onTouchMove(e: TouchEvent): void {
		if (!tracking) return;
		const t = e.touches[0];
		if (Math.hypot(t.clientX - startX, t.clientY - startY) > TAP_MAX_DIST) {
			tracking = false; // arrastre (rotación), cancelar tap
		}
	}

	function onTouchEnd(e: TouchEvent): void {
		const wasSingleTap = tracking && !multiTouch;
		if (e.touches.length === 0) {
			tracking = false;
			multiTouch = false;
		}
		if (!wasSingleTap || e.touches.length > 0) return;

		const t = e.changedTouches[0];
		if (!isValidTap(t.clientX, t.clientY)) return;
		callbacks.onSelect(pick(t.clientX, t.clientY));
	}

	function onTouchCancel(): void {
		tracking = false;
		multiTouch = false;
	}

	// ---------------- Ratón (desktop / emulador) ----------------

	let mouseDown = false;

	function onMouseDown(e: MouseEvent): void {
		if (e.button !== 0) return;
		mouseDown = true;
		startX = e.clientX;
		startY = e.clientY;
		startTime = performance.now();
	}

	function onMouseUp(e: MouseEvent): void {
		if (!mouseDown) return;
		mouseDown = false;
		if (!isValidTap(e.clientX, e.clientY)) return;
		callbacks.onSelect(pick(e.clientX, e.clientY));
	}

	function onMouseMove(e: MouseEvent): void {
		callbacks.onHover?.(pick(e.clientX, e.clientY));
	}

	function onMouseLeave(): void {
		callbacks.onHover?.(null);
	}

	domElement.addEventListener('touchstart', onTouchStart, { passive: true });
	domElement.addEventListener('touchmove', onTouchMove, { passive: true });
	domElement.addEventListener('touchend', onTouchEnd, { passive: true });
	domElement.addEventListener('touchcancel', onTouchCancel, { passive: true });
	domElement.addEventListener('mousedown', onMouseDown);
	domElement.addEventListener('mouseup', onMouseUp);
	domElement.addEventListener('mousemove', onMouseMove);
	domElement.addEventListener('mouseleave', onMouseLeave);

	return () => {
		domElement.removeEventListener('touchstart', onTouchStart);
		domElement.removeEventListener('touchmove', onTouchMove);
		domElement.removeEventListener('touchend', onTouchEnd);
		domElement.removeEventListener('touchcancel', onTouchCancel);
		domElement.removeEventListener('mousedown', onMouseDown);
		domElement.removeEventListener('mouseup', onMouseUp);
		domElement.removeEventListener('mousemove', onMouseMove);
		domElement.removeEventListener('mouseleave', onMouseLeave);
	};
}
