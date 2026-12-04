import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { MUSCLE_DATABASE } from '../../data/muscles';
import { MAX_HIGHLIGHT_VOLUMES, type HighlightVolumeInput } from './body-shader';
import { CameraAnimator } from './camera-animator';
import { buildHitboxes, LABEL_LAYOUT } from './hitboxes';
import { attachInteractions, type InteractionCallbacks } from './interactions';
import { loadBodyModel } from './model-loader';

export interface AnatomyScene {
	setHovered(id: string | null): void;
	setSelected(id: string | null): void;
	/** IDs atenuados (no coincidentes con búsqueda/filtro). null = sin atenuación */
	setDimmed(ids: Set<string> | null): void;
	/** IDs con pulso (coincidentes de búsqueda). null = sin pulso */
	setPulsing(ids: Set<string> | null): void;
	setLabelsVisible(visible: boolean): void;
	/** IDs presentes en la rutina (marca sutil) */
	setInRoutine(ids: Set<string>): void;
	dispose(): void;
}

export interface SceneOptions {
	/** Progreso de descarga del modelo (0-100) */
	onProgress?: (pct: number) => void;
	/** Fracción de la pantalla (0-1) cubierta por la UI inferior (bottom sheet) */
	getBottomOcclusion?: () => number;
}

/** Intensidades objetivo del resaltado sobre la piel según estado */
const INTENSITY_ROUTINE = 0.28;
const INTENSITY_HOVER = 0.65;
const INTENSITY_SELECTED = 0.9;
/** Velocidad del lerp de transición (unidades/seg) */
const HIGHLIGHT_LERP_SPEED = 11;

const HOME_TARGET = new THREE.Vector3(0, 0.95, 0);
const MIN_FRAME_DIST = 0.85;
const MAX_FRAME_DIST = 3.6;

/**
 * Crea la escena anatómica optimizada para móvil. Es async porque carga el
 * GLB realista (Draco) desde la red; lanza si WebGL o la descarga fallan
 * (el llamador muestra el fallback).
 */
export async function createAnatomyScene(
	container: HTMLElement,
	labelsLayer: HTMLElement,
	callbacks: InteractionCallbacks,
	options: SceneOptions = {},
): Promise<AnatomyScene> {
	const width = container.clientWidth;
	const height = container.clientHeight;

	const scene = new THREE.Scene();

	const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
	camera.position.set(0, 1.05, 3.4);

	// ---------- Renderer: presupuesto móvil ----------
	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		alpha: true,
		powerPreference: 'high-performance',
	});
	// Limitar pixelRatio evita sobrecalentar la GPU en pantallas de alta densidad
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.setSize(width, height);
	renderer.setClearColor(0x000000, 0);
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.1;
	// Sin shadow maps: la iluminación es 100% directa (muy barata)
	renderer.shadowMap.enabled = false;
	container.appendChild(renderer.domElement);

	const labelRenderer = new CSS2DRenderer({ element: labelsLayer });
	labelRenderer.setSize(width, height);

	// ---------- Iluminación ligera con contraste anatómico (3 luces directas, sin sombras) ----------
	scene.add(new THREE.HemisphereLight(0xdce6f5, 0x0e1116, 0.72));
	const keyLight = new THREE.DirectionalLight(0xfff6ec, 2.35);
	keyLight.position.set(2.4, 3.2, 3.2);
	scene.add(keyLight);
	const rimLight = new THREE.DirectionalLight(0x00fbfb, 1.3);
	rimLight.position.set(-2.8, 2.2, -3.0);
	scene.add(rimLight);

	// ---------- Modelo realista (GLB + Draco) ----------
	const { group: bodyGroup, highlight } = await loadBodyModel(options.onProgress);
	scene.add(bodyGroup);

	// ---------- Hitboxes musculares (selección + glow) ----------
	const debugHitboxes = new URLSearchParams(window.location.search).has('debugHitboxes');
	const hitboxes = buildHitboxes(debugHitboxes);
	scene.add(hitboxes.group);

	// ---------- Controles táctiles ----------
	const controls = new OrbitControls(camera, renderer.domElement);
	controls.target.copy(HOME_TARGET);
	controls.enablePan = false; // sin desplazamiento lateral: confunde en pantalla chica
	controls.enableDamping = true;
	controls.dampingFactor = 0.08;
	controls.rotateSpeed = 0.6;
	controls.zoomSpeed = 0.8;
	controls.minDistance = 1.1;
	controls.maxDistance = 6;
	controls.minPolarAngle = Math.PI * 0.15;
	controls.maxPolarAngle = Math.PI * 0.78;
	// Un dedo rota, dos dedos = pinch-zoom (sin pan)
	controls.touches.ONE = THREE.TOUCH.ROTATE;
	controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;

	const animator = new CameraAnimator(camera, controls);

	// Distancia inicial: encuadra el cuerpo entero según el aspecto actual
	homeFrame(true);
	controls.update();

	// ---------- Etiquetas anatómicas (CSS2D) ----------
	const labelObjects: CSS2DObject[] = [];
	for (const muscle of MUSCLE_DATABASE) {
		const anchor = hitboxes.anchors.get(muscle.id);
		if (!anchor) continue;
		const el = document.createElement('div');
		el.className = 'anatomy-label';
		el.textContent = muscle.title;
		el.dataset.muscleId = muscle.id;
		const obj = new CSS2DObject(el);
		// Distribución izquierda/derecha + ajuste vertical desde LABEL_LAYOUT
		const layout = LABEL_LAYOUT[muscle.id];
		const side = layout?.side ?? (anchor.position.x >= 0 ? 1 : -1);
		obj.position.set(side * (layout?.dx ?? 0.22), layout?.dy ?? 0.06, 0);
		anchor.add(obj);
		labelObjects.push(obj);
	}

	// ---------- Estado visual (con transiciones suaves por músculo) ----------
	let hoveredId: string | null = null;
	let selectedId: string | null = null;
	let framedId: string | null = null; // último músculo encuadrado (evita re-encuadres)
	let dimmedIds: Set<string> | null = null;
	let pulsingIds: Set<string> | null = null;
	let routineIds = new Set<string>();
	let pulseTime = 0;

	const muscleIds = Array.from(hitboxes.volumesByMuscle.keys());
	const currentIntensity = new Map<string, number>(muscleIds.map((id) => [id, 0]));
	const currentRim = new Map<string, number>(muscleIds.map((id) => [id, 0]));
	const activeVolumes: HighlightVolumeInput[] = [];

	function targetForMuscle(id: string): { intensity: number; rim: number } {
		if (id === selectedId) {
			return {
				intensity: INTENSITY_SELECTED + 0.1 * Math.sin(pulseTime * 3),
				rim: 1.0,
			};
		}
		if (id === hoveredId) {
			return { intensity: INTENSITY_HOVER, rim: 0.75 };
		}
		if (pulsingIds?.has(id)) {
			return {
				intensity: 0.36 + 0.22 * Math.sin(pulseTime * 5),
				rim: 0.65,
			};
		}
		if (routineIds.has(id)) {
			return { intensity: INTENSITY_ROUTINE, rim: 0.25 };
		}
		return { intensity: 0, rim: 0 };
	}

	function updateHighlights(dt: number): void {
		const alpha = 1 - Math.exp(-HIGHLIGHT_LERP_SPEED * dt);

		// Prioridad: seleccionado → hover → pulso de búsqueda → rutina
		// Así los músculos activos siempre entran dentro de MAX_HIGHLIGHT_VOLUMES.
		activeVolumes.length = 0;

		const pushMuscle = (id: string) => {
			if (activeVolumes.length >= MAX_HIGHLIGHT_VOLUMES) return;
			const intensity = currentIntensity.get(id) ?? 0;
			if (intensity <= 0.004) return;
			const rim = currentRim.get(id) ?? 0;
			const vols = hitboxes.volumesByMuscle.get(id);
			if (!vols) return;
			for (const v of vols) {
				if (activeVolumes.length >= MAX_HIGHLIGHT_VOLUMES) break;
				activeVolumes.push({
					row0: v.row0,
					row1: v.row1,
					row2: v.row2,
					halfHeight: v.halfHeight,
					color: v.color,
					intensity,
					rimStrength: rim,
				});
			}
		};

		// Actualiza suavizado de todos los músculos
		for (const id of muscleIds) {
			const target = targetForMuscle(id);
			const prevI = currentIntensity.get(id) ?? 0;
			const nextI = prevI + (target.intensity - prevI) * alpha;
			currentIntensity.set(id, nextI < 0.002 && target.intensity === 0 ? 0 : nextI);

			const prevR = currentRim.get(id) ?? 0;
			currentRim.set(id, prevR + (target.rim - prevR) * alpha);
		}

		if (selectedId) pushMuscle(selectedId);
		if (hoveredId && hoveredId !== selectedId) pushMuscle(hoveredId);
		if (pulsingIds) {
			for (const id of pulsingIds) {
				if (id !== selectedId && id !== hoveredId) pushMuscle(id);
			}
		}
		for (const id of muscleIds) {
			if (id === selectedId || id === hoveredId || pulsingIds?.has(id)) continue;
			pushMuscle(id);
		}

		highlight.update(activeVolumes, pulseTime);
	}

	function refreshLabels(): void {
		for (const obj of labelObjects) {
			const el = obj.element;
			const id = el.dataset.muscleId!;
			const isDimmed = dimmedIds !== null && !dimmedIds.has(id);
			el.classList.toggle('opacity-25', isDimmed && id !== selectedId);
			el.classList.toggle('anatomy-label--active', id === selectedId);
		}
	}

	// ---------- Encuadre de cámara ----------

	/** FOV vertical efectivo limitado por el eje más estrecho (portrait) */
	function limitingHalfFovTan(): number {
		const vTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
		return Math.min(vTan, vTan * camera.aspect);
	}

	function frameDistance(radius: number): number {
		const dist = (radius / limitingHalfFovTan()) * 1.3;
		return THREE.MathUtils.clamp(dist, MIN_FRAME_DIST, MAX_FRAME_DIST);
	}

	function homeFrame(immediate = false): void {
		// El cuerpo mide 1.8 de alto y ±0.69 de envergadura (T-pose)
		const radius = camera.aspect >= 1 ? 0.98 : 0.78;
		animator.flyTo(HOME_TARGET, frameDistance(radius), immediate);
	}

	function frameMuscle(id: string, immediate = false): void {
		const bounds = hitboxes.bounds.get(id);
		if (!bounds) return;

		const dist = frameDistance(bounds.radius);

		// Compensa la UI inferior: desplaza el objetivo hacia abajo (en el eje
		// "up" de cámara) para que el músculo quede centrado en la banda visible
		const occlusion = THREE.MathUtils.clamp(options.getBottomOcclusion?.() ?? 0, 0, 0.6);
		const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
		const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
		const target = bounds.center.clone().addScaledVector(camUp, -occlusion * halfH);

		animator.flyTo(target, dist, immediate);
	}

	// ---------- Interacción táctil ----------
	const detach = attachInteractions(renderer.domElement, camera, hitboxes.pickMeshes, {
		onSelect: callbacks.onSelect,
		onHover(id) {
			if (hoveredId === id) return;
			hoveredId = id;
			renderer.domElement.style.cursor = id ? 'pointer' : '';
		},
	});

	// ---------- Bucle de render ----------
	let lastTime = performance.now();
	let rafId = 0;
	function animate(): void {
		rafId = requestAnimationFrame(animate);
		const now = performance.now();
		const dt = Math.min((now - lastTime) / 1000, 0.1);
		lastTime = now;
		pulseTime = now / 1000;
		animator.update(dt);
		controls.update();
		updateHighlights(dt);
		renderer.render(scene, camera);
		labelRenderer.render(scene, camera);
	}
	animate();

	// ---------- Resize: orientación + barra de direcciones ----------
	// ResizeObserver sobre el contenedor (100dvh) cubre ambos casos: al rotar
	// el dispositivo y al mostrarse/ocultarse la barra del navegador móvil.
	const resizeObserver = new ResizeObserver(() => {
		const w = container.clientWidth;
		const h = container.clientHeight;
		if (w === 0 || h === 0) return;
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		renderer.setSize(w, h);
		labelRenderer.setSize(w, h);
		// Recoloca el encuadre con el nuevo aspecto (sin animación brusca)
		if (selectedId) frameMuscle(selectedId, true);
	});
	resizeObserver.observe(container);

	refreshLabels();

	return {
		setHovered(id) {
			hoveredId = id;
		},
		setSelected(id) {
			const changed = id !== framedId;
			selectedId = id;
			refreshLabels();
			// Encuadre solo cuando cambia la selección (no en cada sync del store)
			if (changed) {
				framedId = id;
				if (id) frameMuscle(id);
				else homeFrame();
			}
		},
		setDimmed(ids) {
			dimmedIds = ids;
			refreshLabels();
		},
		setPulsing(ids) {
			pulsingIds = ids;
		},
		setLabelsVisible(visible) {
			labelsLayer.style.display = visible ? '' : 'none';
		},
		setInRoutine(ids) {
			routineIds = ids;
		},
		dispose() {
			cancelAnimationFrame(rafId);
			resizeObserver.disconnect();
			detach();
			animator.dispose();
			controls.dispose();
			for (const mesh of hitboxes.pickMeshes) {
				mesh.geometry.dispose();
				(mesh.material as THREE.Material).dispose();
			}
			bodyGroup.traverse((obj) => {
				const mesh = obj as THREE.Mesh;
				if (mesh.isMesh) {
					mesh.geometry.dispose();
					(mesh.material as THREE.Material).dispose();
				}
			});
			renderer.dispose();
			renderer.domElement.remove();
		},
	};
}
