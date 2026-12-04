import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { createBodyMaterial, type BodyHighlightController } from './body-shader';

/**
 * Carga `human_body.glb` (Draco-comprimido con gltf-transform, ~600 KB).
 *
 * - DRACOLoader con decoder local en /draco (sin CDN, funciona offline).
 * - Normaliza el modelo: altura TARGET_HEIGHT, pies en y=0, centrado en X/Z.
 * - Aplica el material obsidiana con shader de resaltado muscular proyectado
 *   sobre la piel (sin texturas → VRAM mínima y un solo draw call).
 */

const MODEL_URL = '/models/human_body.glb';
const DRACO_DECODER_PATH = '/draco/';
const TARGET_HEIGHT = 1.8;

export interface LoadedBody {
	group: THREE.Group;
	mesh: THREE.Mesh;
	highlight: BodyHighlightController;
}

export async function loadBodyModel(onProgress?: (pct: number) => void): Promise<LoadedBody> {
	const draco = new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH);
	draco.preload();

	const loader = new GLTFLoader().setDRACOLoader(draco);
	const gltf = await loader.loadAsync(MODEL_URL, (event) => {
		if (event.total > 0) onProgress?.(Math.round((event.loaded / event.total) * 100));
	});
	onProgress?.(100);

	const model = gltf.scene;

	// Normalización: escala a altura humana y apoya los pies en el suelo
	const box = new THREE.Box3().setFromObject(model);
	const size = box.getSize(new THREE.Vector3());
	model.scale.multiplyScalar(TARGET_HEIGHT / size.y);

	box.setFromObject(model);
	const center = box.getCenter(new THREE.Vector3());
	model.position.x -= center.x;
	model.position.z -= center.z;
	model.position.y -= box.min.y;

	// Material obsidiana con shader de resaltado muscular sobre la piel
	const highlight = createBodyMaterial();

	let mesh: THREE.Mesh | null = null;
	model.traverse((obj) => {
		if ((obj as THREE.Mesh).isMesh) {
			const m = obj as THREE.Mesh;
			m.material = highlight.material;
			m.castShadow = false;
			m.receiveShadow = false;
			mesh = m;
		}
	});
	if (!mesh) throw new Error('El modelo no contiene mallas');

	model.updateMatrixWorld(true);

	const group = new THREE.Group();
	group.name = 'human-body';
	group.add(model);

	return { group, mesh, highlight };
}
