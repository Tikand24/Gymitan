import * as THREE from 'three';

/**
 * Shader proyectado sobre la malla real de `human_body.glb`.
 *
 * En lugar de renderizar esferas/cápsulas flotando encima del cuerpo, este
 * módulo extiende el `MeshStandardMaterial` del cuerpo vía `onBeforeCompile`
 * para evaluar la distancia suave (SDF) a los volúmenes musculares activos
 * directamente sobre la piel del modelo:
 *  - Respeta la oclusión real (depthTest normal, no atraviesa el cuerpo).
 *  - Conserva el relieve esculpido y la iluminación PBR del modelo.
 *  - Añade brillo Fresnel, contorno anatómico suave y micro-estriación sutil.
 *  - Mantiene 1 solo draw call y presupuesto móvil.
 */

/** Máximo de volúmenes musculares activos simultáneamente en el shader */
export const MAX_HIGHLIGHT_VOLUMES = 24;

export interface HighlightVolumeInput {
	/** 3 filas de la matriz inversa afín (mundo → espacio local unitario del volumen) */
	row0: THREE.Vector4;
	row1: THREE.Vector4;
	row2: THREE.Vector4;
	/** Media altura de la cápsula en espacio local (0 para esfera/elipsoide) */
	halfHeight: number;
	/** Color lineal del grupo muscular */
	color: THREE.Color;
	/** Intensidad suavizada [0..1] */
	intensity: number;
	/** Fuerza del anillo de contorno [0..1] (más marcada en hover/selección) */
	rimStrength: number;
}

export interface BodyHighlightController {
	material: THREE.MeshStandardMaterial;
	/** Actualiza los volúmenes activos y el tiempo de animación */
	update(volumes: HighlightVolumeInput[], time: number): void;
}

export function createBodyMaterial(): BodyHighlightController {
	const row0Arr = Array.from({ length: MAX_HIGHLIGHT_VOLUMES }, () => new THREE.Vector4());
	const row1Arr = Array.from({ length: MAX_HIGHLIGHT_VOLUMES }, () => new THREE.Vector4());
	const row2Arr = Array.from({ length: MAX_HIGHLIGHT_VOLUMES }, () => new THREE.Vector4());
	const colorIntArr = Array.from({ length: MAX_HIGHLIGHT_VOLUMES }, () => new THREE.Vector4());
	const metaArr = Array.from({ length: MAX_HIGHLIGHT_VOLUMES }, () => new THREE.Vector2());

	const uniforms = {
		uHlCount: { value: 0 },
		uHlTime: { value: 0 },
		uHlRow0: { value: row0Arr },
		uHlRow1: { value: row1Arr },
		uHlRow2: { value: row2Arr },
		uHlColorInt: { value: colorIntArr },
		uHlMeta: { value: metaArr },
	};

	// Material grafito/obsidiana alineado con DESIGN.md (Kinetic Obsidian):
	// oscuro y con brillo especular controlado para resaltar relieves musculares
	// y maximizar el contraste con los acentos neón.
	const material = new THREE.MeshStandardMaterial({
		color: new THREE.Color('#4c4f57'),
		roughness: 0.5,
		metalness: 0.18,
	});

	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);

		// ---------- Vertex Shader ----------
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`
				#include <common>
				varying vec3 vBodyWorldPos;
				varying vec3 vBodyWorldNormal;
				`,
			)
			.replace(
				'#include <begin_vertex>',
				`
				#include <begin_vertex>
				vec4 bodyWp = modelMatrix * vec4(transformed, 1.0);
				vBodyWorldPos = bodyWp.xyz;
				vBodyWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
				`,
			);

		// ---------- Fragment Shader ----------
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`
				#include <common>
				#define MAX_HL_VOLUMES ${MAX_HIGHLIGHT_VOLUMES}
				uniform int uHlCount;
				uniform float uHlTime;
				uniform vec4 uHlRow0[MAX_HL_VOLUMES];
				uniform vec4 uHlRow1[MAX_HL_VOLUMES];
				uniform vec4 uHlRow2[MAX_HL_VOLUMES];
				uniform vec4 uHlColorInt[MAX_HL_VOLUMES];
				uniform vec2 uHlMeta[MAX_HL_VOLUMES];
				varying vec3 vBodyWorldPos;
				varying vec3 vBodyWorldNormal;

				float evalVolumeMask(vec3 wp, vec4 r0, vec4 r1, vec4 r2, float halfH, out float outDist) {
					vec3 lp = vec3(
						dot(r0.xyz, wp) + r0.w,
						dot(r1.xyz, wp) + r1.w,
						dot(r2.xyz, wp) + r2.w
					);
					lp.y -= clamp(lp.y, -halfH, halfH);
					float d = length(lp);
					outDist = d;
					// Transición orgánica sobre la piel (sin borde duro de esfera)
					return 1.0 - smoothstep(0.62, 1.06, d);
				}
				`,
			)
			.replace(
				'#include <color_fragment>',
				`
				#include <color_fragment>
				vec3 hlAccumColor = vec3(0.0);
				float hlAccumWeight = 0.0;
				float hlAccumContour = 0.0;
				vec3 hlContourColor = vec3(0.0);

				for (int i = 0; i < MAX_HL_VOLUMES; i++) {
					if (i >= uHlCount) break;
					float dist = 0.0;
					float mask = evalVolumeMask(
						vBodyWorldPos,
						uHlRow0[i],
						uHlRow1[i],
						uHlRow2[i],
						uHlMeta[i].x,
						dist
					);
					if (mask > 0.001) {
						float intensity = uHlColorInt[i].a;
						vec3 col = uHlColorInt[i].rgb;
						float w = mask * intensity;
						// Combinación suave tipo max/screen para evitar saturación en zonas solapadas
						hlAccumColor = max(hlAccumColor, col * w);
						hlAccumWeight = max(hlAccumWeight, w);

						// Anillo de contorno sutil en el borde del grupo muscular
						float ring = smoothstep(0.76, 0.92, dist) * (1.0 - smoothstep(0.92, 1.06, dist));
						float cw = ring * intensity * uHlMeta[i].y;
						hlAccumContour = max(hlAccumContour, cw);
						hlContourColor = max(hlContourColor, col * cw);
					}
				}

				// Tiñe el albedo base para que la iluminación PBR esculpida siga marcando relieves
				diffuseColor.rgb = mix(diffuseColor.rgb, hlAccumColor * 1.15 + diffuseColor.rgb * 0.35, clamp(hlAccumWeight * 0.72, 0.0, 0.85));
				`,
			)
			.replace(
				'#include <emissivemap_fragment>',
				`
				#include <emissivemap_fragment>
				vec3 bodyN = normalize(vBodyWorldNormal);
				vec3 bodyV = normalize(cameraPosition - vBodyWorldPos);
				float bodyNdotV = clamp(dot(bodyN, bodyV), 0.0, 1.0);
				float bodyFresnel = pow(1.0 - bodyNdotV, 2.6);

				// Rim obsidiana muy sutil en todo el cuerpo para separar silueta del fondo #0a0a0a
				totalEmissiveRadiance += vec3(0.14, 0.19, 0.22) * bodyFresnel * 0.38;

				if (hlAccumWeight > 0.001 || hlAccumContour > 0.001) {
					// Micro-estriación técnica sutil que acompaña el volumen muscular
					float scan = 0.92 + 0.08 * sin(vBodyWorldPos.y * 140.0 - uHlTime * 2.4);
					// Emisivo modulado por Fresnel + ángulo de luz para preservar volumen 3D
					float reliefMod = mix(0.45, 1.15, bodyFresnel) * scan;
					totalEmissiveRadiance += hlAccumColor * (0.42 * reliefMod);
					totalEmissiveRadiance += hlContourColor * (0.55 + 0.45 * bodyFresnel);
				}
				`,
			);
	};

	material.customProgramCacheKey = () => 'itan-gym-body-highlight-v1';

	function update(volumes: HighlightVolumeInput[], time: number): void {
		const count = Math.min(volumes.length, MAX_HIGHLIGHT_VOLUMES);
		uniforms.uHlCount.value = count;
		uniforms.uHlTime.value = time;

		for (let i = 0; i < count; i++) {
			const v = volumes[i];
			row0Arr[i].copy(v.row0);
			row1Arr[i].copy(v.row1);
			row2Arr[i].copy(v.row2);
			colorIntArr[i].set(v.color.r, v.color.g, v.color.b, v.intensity);
			metaArr[i].set(v.halfHeight, v.rimStrength);
		}
	}

	return { material, update };
}
