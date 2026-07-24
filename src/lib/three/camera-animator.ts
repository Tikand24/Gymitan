import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Animador de cámara sin dependencias (lerp + easing cúbico).
 *
 * Encuadra suavemente un punto de interés moviendo `controls.target` y la
 * posición de la cámara a la distancia deseada, conservando el ángulo de
 * órbita actual (si el usuario mira la espalda, el encuadre no gira al
 * frente). Cualquier gesto del usuario cancela la animación en curso.
 */

const DURATION_S = 0.85;

function easeInOutCubic(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class CameraAnimator {
	private readonly camera: THREE.PerspectiveCamera;
	private readonly controls: OrbitControls;
	private readonly onUserGesture = (): void => this.cancel();

	private active = false;
	private elapsed = 0;
	private fromTarget = new THREE.Vector3();
	private toTarget = new THREE.Vector3();
	private fromPos = new THREE.Vector3();
	private toPos = new THREE.Vector3();

	constructor(camera: THREE.PerspectiveCamera, controls: OrbitControls) {
		this.camera = camera;
		this.controls = controls;
		controls.addEventListener('start', this.onUserGesture);
	}

	get isAnimating(): boolean {
		return this.active;
	}

	/**
	 * Vuela hacia `target` colocando la cámara a `distance` del mismo,
	 * manteniendo la dirección de vista actual.
	 */
	flyTo(target: THREE.Vector3, distance: number, immediate = false): void {
		const direction = this.camera.position.clone().sub(this.controls.target).normalize();
		const destination = target.clone().addScaledVector(direction, distance);

		if (immediate) {
			this.cancel();
			this.controls.target.copy(target);
			this.camera.position.copy(destination);
			this.controls.update();
			return;
		}

		this.fromTarget.copy(this.controls.target);
		this.toTarget.copy(target);
		this.fromPos.copy(this.camera.position);
		this.toPos.copy(destination);
		this.elapsed = 0;
		this.active = true;
	}

	cancel(): void {
		this.active = false;
	}

	/** Llamar en cada frame con el delta en segundos */
	update(dt: number): void {
		if (!this.active) return;
		this.elapsed += dt;
		const k = easeInOutCubic(Math.min(this.elapsed / DURATION_S, 1));
		this.controls.target.lerpVectors(this.fromTarget, this.toTarget, k);
		this.camera.position.lerpVectors(this.fromPos, this.toPos, k);
		if (this.elapsed >= DURATION_S) this.active = false;
	}

	dispose(): void {
		this.controls.removeEventListener('start', this.onUserGesture);
	}
}
