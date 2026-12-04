import * as THREE from 'three';
import { MUSCLE_DATABASE } from '../../data/muscles';

/**
 * Hitboxes anatómicos para `human_body.glb`.
 *
 * El modelo realista es una malla única sin segmentación muscular, por lo que
 * la selección y el resaltado se resuelven con una capa de colisiones simples
 * (esferas/cápsulas de baja poligonización) posicionadas sobre cada grupo
 * muscular. Ventajas para móvil:
 *  - Raycast contra ~24 mallas simples en vez de ~250k triángulos.
 *  - Las mismas mallas actúan como "silueta brillante" (glow aditivo).
 *
 * Espacio del modelo: origen en los pies, altura ~1.8, frente hacia +Z,
 * brazos en A-pose: caen ~55° desde el hombro (±0.23, 1.47) hacia el codo
 * (±0.45, 1.16) y la muñeca (±0.57, 1.02).
 */

type V3 = [number, number, number];

interface HitboxSpec {
	/** muscleId de MUSCLE_DATABASE */
	id: string;
	geo: 'sphere' | 'capsule';
	/** radio base */
	r: number;
	/** largo del cilindro (solo capsule) */
	len?: number;
	pos: V3;
	rot?: V3;
	/** aplanado no uniforme (multiplica al radio) */
	scale?: V3;
}

const SPECS: HitboxSpec[] = [
	// ---------- Torso: frente ----------
	{ id: 'pectorales', geo: 'sphere', r: 0.105, pos: [0.095, 1.375, 0.095], scale: [1.05, 0.8, 0.55] },
	{ id: 'pectorales', geo: 'sphere', r: 0.105, pos: [-0.095, 1.375, 0.095], scale: [1.05, 0.8, 0.55] },
	{ id: 'abdominales', geo: 'capsule', r: 0.088, len: 0.22, pos: [0, 1.05, 0.08], scale: [1, 1, 0.6] },
	{ id: 'oblicuos', geo: 'sphere', r: 0.085, pos: [0.16, 1.06, 0.05], rot: [0, 0, -0.2], scale: [0.65, 1.5, 0.7] },
	{ id: 'oblicuos', geo: 'sphere', r: 0.085, pos: [-0.16, 1.06, 0.05], rot: [0, 0, 0.2], scale: [0.65, 1.5, 0.7] },

	// ---------- Torso: espalda ----------
	{ id: 'dorsal-ancho', geo: 'sphere', r: 0.1, pos: [0.15, 1.28, -0.08], rot: [0, 0, 0.2], scale: [0.7, 1.45, 0.55] },
	{ id: 'dorsal-ancho', geo: 'sphere', r: 0.1, pos: [-0.15, 1.28, -0.08], rot: [0, 0, -0.2], scale: [0.7, 1.45, 0.55] },
	{ id: 'trapecios-romboides', geo: 'sphere', r: 0.105, pos: [0, 1.5, -0.07], scale: [1.6, 0.85, 0.55] },
	// Romboides: zona media de la espalda, entre las escápulas
	{ id: 'trapecios-romboides', geo: 'sphere', r: 0.09, pos: [0, 1.34, -0.09], scale: [1.15, 0.75, 0.5] },
	{ id: 'zona-lumbar', geo: 'capsule', r: 0.075, len: 0.12, pos: [0, 1.08, -0.085], scale: [1.25, 1, 0.55] },

	// ---------- Hombros (T-pose, cabezas del deltoides) ----------
	{ id: 'deltoides-anterior', geo: 'sphere', r: 0.08, pos: [0.2, 1.5, 0.05], scale: [0.9, 1, 0.8] },
	{ id: 'deltoides-anterior', geo: 'sphere', r: 0.08, pos: [-0.2, 1.5, 0.05], scale: [0.9, 1, 0.8] },
	{ id: 'deltoides-lateral', geo: 'sphere', r: 0.085, pos: [0.25, 1.5, 0], scale: [0.9, 1, 0.9] },
	{ id: 'deltoides-lateral', geo: 'sphere', r: 0.085, pos: [-0.25, 1.5, 0], scale: [0.9, 1, 0.9] },
	{ id: 'deltoides-posterior', geo: 'sphere', r: 0.08, pos: [0.2, 1.5, -0.05], scale: [0.9, 1, 0.8] },
	{ id: 'deltoides-posterior', geo: 'sphere', r: 0.08, pos: [-0.2, 1.5, -0.05], scale: [0.9, 1, 0.8] },

	// ---------- Brazos (A-pose: caen ~55° hacia el codo en ±X) ----------
	// Bíceps: cara anterior del brazo superior (hombro 0.23,1.47 → codo 0.45,1.16)
	{ id: 'biceps', geo: 'capsule', r: 0.055, len: 0.14, pos: [0.32, 1.34, 0.035], rot: [0, 0, 0.62] },
	{ id: 'biceps', geo: 'capsule', r: 0.055, len: 0.14, pos: [-0.32, 1.34, 0.035], rot: [0, 0, -0.62] },
	// Tríceps: cara posterior del brazo superior
	{ id: 'triceps', geo: 'capsule', r: 0.055, len: 0.14, pos: [0.325, 1.32, -0.045], rot: [0, 0, 0.62] },
	{ id: 'triceps', geo: 'capsule', r: 0.055, len: 0.14, pos: [-0.325, 1.32, -0.045], rot: [0, 0, -0.62] },
	// Antebrazos: codo 0.45,1.16 → muñeca 0.565,1.02
	{ id: 'antebrazos', geo: 'capsule', r: 0.045, len: 0.12, pos: [0.5, 1.1, 0.01], rot: [0, 0, 0.62] },
	{ id: 'antebrazos', geo: 'capsule', r: 0.045, len: 0.12, pos: [-0.5, 1.1, 0.01], rot: [0, 0, -0.62] },

	// ---------- Tren inferior ----------
	{ id: 'gluteos', geo: 'sphere', r: 0.1, pos: [0.09, 0.92, -0.08], scale: [0.95, 1.1, 0.85] },
	{ id: 'gluteos', geo: 'sphere', r: 0.1, pos: [-0.09, 0.92, -0.08], scale: [0.95, 1.1, 0.85] },
	// Glúteo medio: cara lateral de la pelvis
	{ id: 'gluteos', geo: 'sphere', r: 0.07, pos: [0.17, 0.98, -0.02], scale: [0.7, 1, 0.8] },
	{ id: 'gluteos', geo: 'sphere', r: 0.07, pos: [-0.17, 0.98, -0.02], scale: [0.7, 1, 0.8] },
	{ id: 'cuadriceps', geo: 'capsule', r: 0.09, len: 0.28, pos: [0.105, 0.6, 0.03], scale: [1, 1, 0.9] },
	{ id: 'cuadriceps', geo: 'capsule', r: 0.09, len: 0.28, pos: [-0.105, 0.6, 0.03], scale: [1, 1, 0.9] },
	{ id: 'isquiotibiales', geo: 'capsule', r: 0.085, len: 0.26, pos: [0.105, 0.6, -0.045] },
	{ id: 'isquiotibiales', geo: 'capsule', r: 0.085, len: 0.26, pos: [-0.105, 0.6, -0.045] },
	{ id: 'gemelos-pantorrillas', geo: 'capsule', r: 0.065, len: 0.14, pos: [0.095, 0.3, -0.025] },
	{ id: 'gemelos-pantorrillas', geo: 'capsule', r: 0.065, len: 0.14, pos: [-0.095, 0.3, -0.025] },
];

/**
 * Distribución de las etiquetas anatómicas (CSS2D) alrededor del modelo.
 * Reparte las etiquetas entre el lado izquierdo (-1) y derecho (+1) y aplica
 * un ajuste vertical (dy) para evitar solapamientos entre músculos vecinos.
 */
export interface LabelLayout {
	/** lado del cuerpo donde cuelga la etiqueta */
	side: 1 | -1;
	/** separación horizontal desde el ancla */
	dx: number;
	/** ajuste vertical respecto al ancla */
	dy: number;
}

export const LABEL_LAYOUT: Record<string, LabelLayout> = {
	'trapecios-romboides': { side: 1, dx: 0.3, dy: 0.14 },
	'deltoides-lateral': { side: 1, dx: 0.12, dy: 0.04 },
	antebrazos: { side: 1, dx: -0.08, dy: -0.16 },
	'deltoides-posterior': { side: 1, dx: 0.14, dy: -0.06 },
	triceps: { side: 1, dx: 0.2, dy: -0.1 },
	'zona-lumbar': { side: 1, dx: 0.3, dy: 0.04 },
	oblicuos: { side: 1, dx: 0.22, dy: -0.04 },
	cuadriceps: { side: 1, dx: 0.22, dy: 0 },
	'deltoides-anterior': { side: -1, dx: 0.14, dy: 0.08 },
	biceps: { side: -1, dx: 0.2, dy: 0.1 },
	pectorales: { side: -1, dx: 0.22, dy: 0 },
	'dorsal-ancho': { side: -1, dx: 0.22, dy: 0 },
	abdominales: { side: -1, dx: 0.22, dy: 0.02 },
	gluteos: { side: -1, dx: 0.22, dy: -0.08 },
	isquiotibiales: { side: -1, dx: 0.1, dy: 0 },
	'gemelos-pantorrillas': { side: -1, dx: 0.22, dy: -0.02 },
};

export interface MuscleBounds {
	center: THREE.Vector3;
	/** radio de la esfera envolvente de todos los hitboxes del músculo */
	radius: number;
}

export interface HitboxVolume {
	muscleId: string;
	color: THREE.Color;
	/** 3 filas de la matriz inversa afín (mundo → espacio local unitario del volumen) */
	row0: THREE.Vector4;
	row1: THREE.Vector4;
	row2: THREE.Vector4;
	/** Media altura de la cápsula en espacio local (0 para esfera/elipsoide) */
	halfHeight: number;
}

export interface HitboxBuild {
	group: THREE.Group;
	/** Mallas contra las que se hace raycast (todas; invisibles salvo en debug) */
	pickMeshes: THREE.Mesh[];
	/** Hitboxes agrupados por muscleId */
	byMuscle: Map<string, THREE.Mesh[]>;
	/** Volúmenes precalculados para el shader de resaltado sobre la piel */
	volumesByMuscle: Map<string, HitboxVolume[]>;
	/** Ancla para la etiqueta CSS2D de cada músculo */
	anchors: Map<string, THREE.Object3D>;
	/** Centro + radio por músculo (para encuadre de cámara) */
	bounds: Map<string, MuscleBounds>;
}

export function buildHitboxes(debug = false): HitboxBuild {
	const group = new THREE.Group();
	group.name = 'hitboxes';

	const muscleColors = new Map(MUSCLE_DATABASE.map((m) => [m.id, m.categoryColor]));
	const byMuscle = new Map<string, THREE.Mesh[]>();
	const volumesByMuscle = new Map<string, HitboxVolume[]>();
	const pickMeshes: THREE.Mesh[] = [];

	const tmpPos = new THREE.Vector3();
	const tmpEuler = new THREE.Euler();
	const tmpQuat = new THREE.Quaternion();
	const tmpScale = new THREE.Vector3();
	const tmpMat = new THREE.Matrix4();

	for (const spec of SPECS) {
		const colorHex = muscleColors.get(spec.id);
		if (!colorHex) {
			console.warn(`[hitboxes] muscleId desconocido: ${spec.id}`);
			continue;
		}

		const color = new THREE.Color(colorHex);

		const geometry =
			spec.geo === 'capsule'
				? new THREE.CapsuleGeometry(spec.r, spec.len ?? 0.1, 4, 10)
				: new THREE.SphereGeometry(spec.r, 16, 10);

		// Las mallas hitbox solo sirven para raycasting (0 draw calls en normal).
		// El resaltado visual se proyecta directamente sobre la piel vía shader.
		const material = new THREE.MeshBasicMaterial({
			color,
			transparent: true,
			opacity: debug ? 0.25 : 0,
			wireframe: debug,
			depthWrite: false,
			visible: debug,
		});

		const mesh = new THREE.Mesh(geometry, material);
		mesh.position.set(...spec.pos);
		if (spec.rot) mesh.rotation.set(...spec.rot);
		if (spec.scale) mesh.scale.set(...spec.scale);
		mesh.userData.muscleId = spec.id;
		mesh.userData.categoryColor = colorHex;

		group.add(mesh);
		pickMeshes.push(mesh);
		const list = byMuscle.get(spec.id) ?? [];
		list.push(mesh);
		byMuscle.set(spec.id, list);

		// Precalcula matriz inversa afín (mundo → volumen unitario) para el shader SDF
		const sx = (spec.scale?.[0] ?? 1) * spec.r;
		const sy = (spec.scale?.[1] ?? 1) * spec.r;
		const sz = (spec.scale?.[2] ?? 1) * spec.r;
		tmpPos.set(...spec.pos);
		tmpEuler.set(...(spec.rot ?? [0, 0, 0]));
		tmpQuat.setFromEuler(tmpEuler);
		tmpScale.set(sx, sy, sz);
		tmpMat.compose(tmpPos, tmpQuat, tmpScale).invert();
		const e = tmpMat.elements;

		const vol: HitboxVolume = {
			muscleId: spec.id,
			color,
			row0: new THREE.Vector4(e[0], e[4], e[8], e[12]),
			row1: new THREE.Vector4(e[1], e[5], e[9], e[13]),
			row2: new THREE.Vector4(e[2], e[6], e[10], e[14]),
			halfHeight: spec.geo === 'capsule' ? ((spec.len ?? 0.1) * 0.5) / spec.r : 0,
		};
		const volList = volumesByMuscle.get(spec.id) ?? [];
		volList.push(vol);
		volumesByMuscle.set(spec.id, volList);
	}

	// Anclas de etiqueta + bounds por músculo
	const anchors = new Map<string, THREE.Object3D>();
	const bounds = new Map<string, MuscleBounds>();
	const tmpBox = new THREE.Box3();

	for (const [id, meshes] of byMuscle) {
		tmpBox.makeEmpty();
		for (const mesh of meshes) tmpBox.expandByObject(mesh);
		const center = tmpBox.getCenter(new THREE.Vector3());
		const size = tmpBox.getSize(new THREE.Vector3());
		bounds.set(id, { center, radius: Math.max(size.x, size.y, size.z) * 0.5 });

		// La etiqueta cuelga del hitbox del lado configurado en LABEL_LAYOUT
		// (reparte las etiquetas entre ambos lados del modelo)
		const side = LABEL_LAYOUT[id]?.side ?? 1;
		const lateral = meshes.reduce((a, b) =>
			side === 1 ? (a.position.x >= b.position.x ? a : b) : (a.position.x <= b.position.x ? a : b),
		);
		const anchor = new THREE.Object3D();
		anchor.position.copy(lateral.position);
		anchor.userData.muscleId = id;
		group.add(anchor);
		anchors.set(id, anchor);
	}

	return { group, pickMeshes, byMuscle, volumesByMuscle, anchors, bounds };
}
