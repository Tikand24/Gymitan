import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	solve2BoneIK,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista lateral, apoyo de mano y rodilla en banco plano)
const SHOULDER: Vec2 = { x: 222, y: 106 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Recorrido de la mancuerna: desde extensión vertical hacia la cadera en arco corto
const HAND_BOTTOM: Vec2 = { x: 226, y: 178 };
const HAND_TOP: Vec2 = { x: 176, y: 132 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.4,
		cue: 'Lleva la mancuerna hacia la cadera en un arco corto manteniendo el codo pegado al torso.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.55,
		cue: 'Pausa arriba apretando el dorsal ancho sin rotar la columna ni elevar el hombro hacia la oreja.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.55,
		end: 0.88,
		cue: 'Desciende la mancuerna con control resistiendo la gravedad y manteniendo la espalda neutra.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.88,
		end: 1.0,
		cue: 'Permite una ligera protracción escapular abajo para estirar por completo el dorsal.',
		emphasis: 'neutral',
	},
];

/** 0 = brazo extendido abajo, 1 = mancuerna en cadera */
function computePull(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.55) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.55) / 0.33);
	return 0;
}

export const remoUnilateralMancuernaAnimation: ExerciseAnimation = {
	id: 'remo-unilateral-mancuerna',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de remo unilateral con mancuerna apoyado en banco plano en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano ----------
		const bench = svgEl('g', { id: 'row-flat-bench' });
		bench.append(
			// Patas del banco
			svgEl('rect', {
				x: 106,
				y: 164,
				width: 10,
				height: FLOOR_Y - 164,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 244,
				y: 164,
				width: 10,
				height: FLOOR_Y - 164,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Bases
			svgEl('rect', {
				x: 96,
				y: FLOOR_Y - 6,
				width: 30,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 234,
				y: FLOOR_Y - 6,
				width: 30,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Chasis horizontal
			svgEl('rect', {
				x: 106,
				y: 163,
				width: 148,
				height: 7,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Tapizado acolchado
			svgEl('rect', {
				x: 94,
				y: 152,
				width: 172,
				height: 11,
				rx: 3,
				fill: '#2c2c2c',
				stroke: 'rgba(255,255,255,0.26)',
				'stroke-width': 1.1,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria hacia la cadera ----------
		svg.append(
			svgEl('path', {
				d: `M ${HAND_BOTTOM.x} ${HAND_BOTTOM.y} Q 204 162 ${HAND_TOP.x} ${HAND_TOP.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: HAND_BOTTOM.x,
				cy: HAND_BOTTOM.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: HAND_TOP.x,
				cy: HAND_TOP.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-db-row' });
		athlete.append(
			// Brazo de apoyo (trasero, apoyado sobre el banco)
			svgEl('line', {
				x1: 224,
				y1: 110,
				x2: 238,
				y2: 150,
				stroke: '#1e1e1e',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: 233,
				y: 148,
				width: 13,
				height: 5,
				rx: 2,
				fill: '#242424',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 0.9,
			}),
			// Pierna de apoyo sobre el banco (rodilla apoyada + empeine)
			svgEl('path', {
				d: 'M 142 118 L 154 148 L 114 149',
				fill: 'none',
				stroke: '#1f1f1f',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna externa firme en el suelo
			svgEl('path', {
				d: 'M 134 118 L 122 169 L 114 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 134 118 L 122 169 L 114 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.25)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 106 213 L 120 213 L 134 217 L 134 220 L 105 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 122,
				cy: 169,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso casi paralelo al suelo (espalda neutra)
			svgEl('path', {
				d: [
					'M 132 104',
					'C 162 96, 198 94, 226 98',
					'C 234 103, 234 116, 222 121',
					'C 192 125, 160 128, 134 126',
					'C 125 122, 125 109, 132 104 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.36)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza alineada con la columna
			svgEl('line', {
				x1: 230,
				y1: 105,
				x2: 242,
				y2: 102,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 254,
				cy: 100,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Resaltado muscular: DORSAL ANCHO (vista lateral)
		const latGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const latShape = svgEl('path', {
			d: 'M 150 105 C 174 98, 200 98, 214 105 C 212 117, 192 122, 162 121 C 151 119, 146 112, 150 105 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const latFibers = svgEl('path', {
			d: 'M 156 111 Q 182 104 208 106 M 158 117 Q 182 112 204 113',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		latGroup.append(latShape, latFibers);

		// Brazo de trabajo (2-bone IK)
		const upperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			latGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);

		// ---------- 4. Mancuerna ----------
		const dumbbell = svgEl('g', { id: 'row-dumbbell' });
		dumbbell.append(
			svgEl('line', {
				x1: -14,
				y1: 0,
				x2: 14,
				y2: 0,
				stroke: '#a8a8a8',
				'stroke-width': 3.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: -18,
				y: -9,
				width: 7,
				height: 18,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 11,
				y: -9,
				width: 7,
				height: 18,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.6,
				fill: '#1e1e1e',
				stroke: 'rgba(229,226,225,0.55)',
				'stroke-width': 1.1,
			}),
		);

		svg.append(athlete, dumbbell);

		// ---------- 5. Vector de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 6. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · BANCO PLANO · DORSAL ANCHO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);

				// Arco suave hacia la cadera
				const hand: Vec2 = {
					x: lerp(HAND_BOTTOM.x, HAND_TOP.x, pull) - Math.sin(pull * Math.PI) * 5,
					y: lerp(HAND_BOTTOM.y, HAND_TOP.y, pull) + Math.sin(pull * Math.PI) * 6,
				};

				// Ligera elevación/retraccción del hombro durante la tracción
				const shoulder: Vec2 = {
					x: SHOULDER.x - pull * 3,
					y: SHOULDER.y - pull * 2,
				};

				const ik = solve2BoneIK(shoulder, hand, UPPER_ARM_LEN, FOREARM_LEN, 1);

				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: ik.joint.x, y2: ik.joint.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: ik.joint.x, y2: ik.joint.y });
				setAttrs(forearm, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
				setAttrs(forearmBone, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: ik.joint.x, cy: ik.joint.y });

				dumbbell.setAttribute(
					'transform',
					`translate(${ik.end.x.toFixed(2)} ${ik.end.y.toFixed(2)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.17 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + pull * 0.67 + peakBoost, 0.22, 1);
				latShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				latShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				latFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -138 : 42;
					forceArrow.setAttribute(
						'transform',
						`translate(${(ik.end.x + 28).toFixed(1)} ${(ik.end.y + 4).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
