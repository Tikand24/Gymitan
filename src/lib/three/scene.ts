import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { MUSCLE_DATABASE } from '../../data/muscles';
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

/** Opacidades del glow según estado */
const OPACITY_ROUTINE = 0.16;
const OPACITY_HOVER = 0.3;
const OPACITY_SELECTED = 0.5;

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

	// ---------- Iluminación ligera (sin sombras dinámicas) ----------
	scene.add(new THREE.HemisphereLight(0xffffff, 0x14161a, 1.0));
	const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
	keyLight.position.set(2, 3, 4);
	scene.add(keyLight);
	const rimLight = new THREE.DirectionalLight(0x00fbfb, 0.9);
	rimLight.position.set(-2.5, 2, -3.5);
	scene.add(rimLight);

	// ---------- Modelo realista (GLB + Draco) ----------
	const { group: bodyGroup } = await loadBodyModel(options.onProgress);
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

	// ---------- Estado visual ----------
	let hoveredId: string | null = null;
	let selectedId: string | null = null;
	let framedId: string | null = null; // último músculo encuadrado (evita re-encuadres)
	let dimmedIds: Set<string> | null = null;
	let pulsingIds: Set<string> | null = null;
	let routineIds = new Set<string>();
	let pulseTime = 0;

	function glowBase(mesh: THREE.Mesh): number {
		const id = mesh.userData.muscleId as string;
		if (id === selectedId) return OPACITY_SELECTED;
		if (id === hoveredId) return OPACITY_HOVER;
		if (pulsingIds?.has(id)) return 0.22;
		if (routineIds.has(id)) return OPACITY_ROUTINE;
		return mesh.userData.baseOpacity as number; // 0 (o valor debug)
	}

	function refresh(): void {
		for (const mesh of hitboxes.pickMeshes) {
			const mat = mesh.material as THREE.MeshBasicMaterial;
			mat.opacity = glowBase(mesh);
			mesh.visible = mat.opacity > 0;
		}
	}

	/** Pulso por frame solo para seleccionado + coincidencias de búsqueda */
	function refreshPulse(): void {
		for (const mesh of hitboxes.pickMeshes) {
			const id = mesh.userData.muscleId as string;
			const mat = mesh.material as THREE.MeshBasicMaterial;
			if (id === selectedId) {
				mat.opacity = OPACITY_SELECTED + 0.08 * Math.sin(pulseTime * 3);
			} else if (pulsingIds?.has(id)) {
				mat.opacity = 0.22 + 0.16 * Math.sin(pulseTime * 5);
			}
		}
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
			refresh();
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
		if (selectedId || (pulsingIds && pulsingIds.size > 0)) refreshPulse();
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

	refresh();
	refreshLabels();

	return {
		setHovered(id) {
			hoveredId = id;
			refresh();
		},
		setSelected(id) {
			const changed = id !== framedId;
			selectedId = id;
			refresh();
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
			refresh();
		},
		setLabelsVisible(visible) {
			labelsLayer.style.display = visible ? '' : 'none';
		},
		setInRoutine(ids) {
			routineIds = ids;
			refresh();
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
