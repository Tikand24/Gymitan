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
 * brazos abiertos en cruz (T-pose) a lo largo de ±X.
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
	{ id: 'pectoralis-major', geo: 'sphere', r: 0.105, pos: [0.095, 1.375, 0.095], scale: [1.05, 0.8, 0.55] },
	{ id: 'pectoralis-major', geo: 'sphere', r: 0.105, pos: [-0.095, 1.375, 0.095], scale: [1.05, 0.8, 0.55] },
	{ id: 'rectus-abdominis', geo: 'capsule', r: 0.088, len: 0.22, pos: [0, 1.05, 0.08], scale: [1, 1, 0.6] },
	{ id: 'obliquus', geo: 'sphere', r: 0.085, pos: [0.16, 1.06, 0.05], rot: [0, 0, -0.2], scale: [0.65, 1.5, 0.7] },
	{ id: 'obliquus', geo: 'sphere', r: 0.085, pos: [-0.16, 1.06, 0.05], rot: [0, 0, 0.2], scale: [0.65, 1.5, 0.7] },

	// ---------- Torso: espalda ----------
	{ id: 'latissimus-dorsi', geo: 'sphere', r: 0.1, pos: [0.15, 1.28, -0.08], rot: [0, 0, 0.2], scale: [0.7, 1.45, 0.55] },
	{ id: 'latissimus-dorsi', geo: 'sphere', r: 0.1, pos: [-0.15, 1.28, -0.08], rot: [0, 0, -0.2], scale: [0.7, 1.45, 0.55] },
	{ id: 'trapezius', geo: 'sphere', r: 0.105, pos: [0, 1.5, -0.07], scale: [1.6, 0.85, 0.55] },

	// ---------- Brazos (T-pose, a lo largo de ±X) ----------
	{ id: 'deltoideus', geo: 'sphere', r: 0.1, pos: [0.205, 1.5, 0], scale: [0.95, 1.05, 1] },
	{ id: 'deltoideus', geo: 'sphere', r: 0.1, pos: [-0.205, 1.5, 0], scale: [0.95, 1.05, 1] },
	{ id: 'biceps-brachii', geo: 'capsule', r: 0.055, len: 0.13, pos: [0.34, 1.485, 0.04], rot: [0, 0, 1.35] },
	{ id: 'biceps-brachii', geo: 'capsule', r: 0.055, len: 0.13, pos: [-0.34, 1.485, 0.04], rot: [0, 0, -1.35] },
	{ id: 'triceps-brachii', geo: 'capsule', r: 0.055, len: 0.13, pos: [0.345, 1.47, -0.04], rot: [0, 0, 1.35] },
	{ id: 'triceps-brachii', geo: 'capsule', r: 0.055, len: 0.13, pos: [-0.345, 1.47, -0.04], rot: [0, 0, -1.35] },

	// ---------- Tren inferior ----------
	{ id: 'gluteus-maximus', geo: 'sphere', r: 0.1, pos: [0.09, 0.92, -0.08], scale: [0.95, 1.1, 0.85] },
	{ id: 'gluteus-maximus', geo: 'sphere', r: 0.1, pos: [-0.09, 0.92, -0.08], scale: [0.95, 1.1, 0.85] },
	{ id: 'quadriceps-femoris', geo: 'capsule', r: 0.09, len: 0.28, pos: [0.105, 0.6, 0.03], scale: [1, 1, 0.9] },
	{ id: 'quadriceps-femoris', geo: 'capsule', r: 0.09, len: 0.28, pos: [-0.105, 0.6, 0.03], scale: [1, 1, 0.9] },
	{ id: 'isquiotibiales', geo: 'capsule', r: 0.085, len: 0.26, pos: [0.105, 0.6, -0.045] },
	{ id: 'isquiotibiales', geo: 'capsule', r: 0.085, len: 0.26, pos: [-0.105, 0.6, -0.045] },
	{ id: 'gastrocnemius', geo: 'capsule', r: 0.065, len: 0.14, pos: [0.095, 0.3, -0.025] },
	{ id: 'gastrocnemius', geo: 'capsule', r: 0.065, len: 0.14, pos: [-0.095, 0.3, -0.025] },
];

export interface MuscleBounds {
	center: THREE.Vector3;
	/** radio de la esfera envolvente de todos los hitboxes del músculo */
	radius: number;
}

export interface HitboxBuild {
	group: THREE.Group;
	/** Mallas contra las que se hace raycast (todas) */
	pickMeshes: THREE.Mesh[];
	/** Hitboxes agrupados por muscleId */
	byMuscle: Map<string, THREE.Mesh[]>;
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
	const pickMeshes: THREE.Mesh[] = [];

	for (const spec of SPECS) {
		const color = muscleColors.get(spec.id);
		if (!color) {
			console.warn(`[hitboxes] muscleId desconocido: ${spec.id}`);
			continue;
		}

		const geometry =
			spec.geo === 'capsule'
				? new THREE.CapsuleGeometry(spec.r, spec.len ?? 0.1, 4, 10)
				: new THREE.SphereGeometry(spec.r, 16, 10);

		// Material glow: aditivo, sin depthTest → silueta brillante visible
		// incluso a través del cuerpo (feedback garantizado en pantalla chica).
		const material = new THREE.MeshBasicMaterial({
			color: new THREE.Color(color),
			transparent: true,
			opacity: debug ? 0.14 : 0,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			depthTest: false,
		});

		const mesh = new THREE.Mesh(geometry, material);
		mesh.position.set(...spec.pos);
		if (spec.rot) mesh.rotation.set(...spec.rot);
		if (spec.scale) mesh.scale.set(...spec.scale);
		mesh.renderOrder = 10;
		mesh.userData.muscleId = spec.id;
		mesh.userData.categoryColor = color;
		mesh.userData.baseOpacity = debug ? 0.14 : 0;

		group.add(mesh);
		pickMeshes.push(mesh);
		const list = byMuscle.get(spec.id) ?? [];
		list.push(mesh);
		byMuscle.set(spec.id, list);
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

		// La etiqueta cuelga del hitbox más lateral (derecho si existe)
		const lateral = meshes.reduce((a, b) => (a.position.x >= b.position.x ? a : b));
		const anchor = new THREE.Object3D();
		anchor.position.copy(lateral.position);
		anchor.userData.muscleId = id;
		group.add(anchor);
		anchors.set(id, anchor);
	}

	return { group, pickMeshes, byMuscle, anchors, bounds };
}
