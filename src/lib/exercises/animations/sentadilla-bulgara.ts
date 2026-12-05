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

// Geometría biomecánica (vista lateral, pie trasero elevado en banco, mancuernas)
const FRONT_ANKLE: Vec2 = { x: 242, y: 214 };
const REAR_ANKLE: Vec2 = { x: 142, y: 162 };
const HIP_TOP: Vec2 = { x: 204, y: 122 };
const HIP_BOTTOM: Vec2 = { x: 196, y: 168 };

const THIGH_LEN = 54;
const SHIN_LEN = 50;
const TORSO_LEN = 54;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.42,
		cue: 'Desciende la cadera en vertical-diagonal con ligera inclinación del torso hacia delante.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'PROFUNDIDAD',
		start: 0.42,
		end: 0.54,
		cue: 'Detén la rodilla trasera cerca del suelo manteniendo el muslo delantero paralelo.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0.54,
		end: 0.88,
		cue: 'Empuja el suelo con toda la planta del pie delantero extendiendo cadera y rodilla.',
		emphasis: 'primary',
	},
	{
		id: 'top',
		label: 'EXTENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Estabiliza arriba sin bloquear la rodilla delantera y prepara la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = posición alta erguida, 1 = profundidad máxima */
function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.54) / 0.34);
	return 0;
}

export const sentadillaBulgaraAnimation: ExerciseAnimation = {
	id: 'sentadilla-bulgara',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de sentadilla búlgara con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco trasero de apoyo ----------
		const bench = svgEl('g', { id: 'bulgarian-bench' });
		bench.append(
			svgEl('rect', {
				x: 84,
				y: 176,
				width: 8,
				height: FLOOR_Y - 176,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 132,
				y: 176,
				width: 8,
				height: FLOOR_Y - 176,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 76,
				y: 165,
				width: 72,
				height: 12,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria de la cadera ----------
		svg.append(
			svgEl('line', {
				x1: HIP_TOP.x,
				y1: HIP_TOP.y,
				x2: HIP_BOTTOM.x,
				y2: HIP_BOTTOM.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HIP_BOTTOM.x, cy: HIP_BOTTOM.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', { cx: HIP_TOP.x, cy: HIP_TOP.y, r: 2.3, fill: accentColor, opacity: 0.6 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-bulgarian' });

		// Pierna trasera (apoyada en el banco)
		const rearThigh = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: REAR_ANKLE.x,
			y2: REAR_ANKLE.y,
			stroke: '#1d1d1d',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
		});
		const rearShin = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: REAR_ANKLE.x,
			y2: REAR_ANKLE.y,
			stroke: '#1b1b1b',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		// Empeine sobre el banco
		const rearFoot = svgEl('path', {
			d: `M ${REAR_ANKLE.x + 2} ${REAR_ANKLE.y - 3} L ${REAR_ANKLE.x - 16} ${REAR_ANKLE.y + 3} L ${REAR_ANKLE.x - 12} ${REAR_ANKLE.y + 7} L ${REAR_ANKLE.x + 5} ${REAR_ANKLE.y + 3} Z`,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.3)',
			'stroke-width': 1,
		});

		// Torso y cabeza
		const torso = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: HIP_TOP.x,
			y2: HIP_TOP.y - TORSO_LEN,
			stroke: '#252525',
			'stroke-width': 18,
			'stroke-linecap': 'round',
		});
		const torsoBone = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: HIP_TOP.x,
			y2: HIP_TOP.y - TORSO_LEN,
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const head = svgEl('circle', {
			cx: HIP_TOP.x + 6,
			cy: HIP_TOP.y - TORSO_LEN - 17,
			r: 11,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Pierna delantera activa (2-bone IK)
		const frontThigh = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: '#282828',
			'stroke-width': 15.5,
			'stroke-linecap': 'round',
		});
		const frontThighBone = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const frontShin = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: '#262626',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const frontShinBone = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Pie delantero firme en el suelo
		const frontFoot = svgEl('path', {
			d: `M ${FRONT_ANKLE.x - 7} ${FRONT_ANKLE.y - 4} L ${FRONT_ANKLE.x + 8} ${FRONT_ANKLE.y - 1} L ${FRONT_ANKLE.x + 21} ${FLOOR_Y - 1} L ${FRONT_ANKLE.x - 8} ${FLOOR_Y - 1} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});

		// Resaltado muscular: Glúteo mayor (posterior de la cadera)
		const gluteGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const gluteShape = svgEl('path', {
			d: 'M -13 -6 C -16 4, -10 14, -1 14 C 5 12, 6 2, 2 -6 C -3 -11, -10 -10, -13 -6 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const gluteFibers = svgEl('path', {
			d: 'M -10 -2 Q -10 6 -3 10 M -6 -3 Q -5 5 0 9',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		gluteGroup.append(gluteShape, gluteFibers);

		// Resaltado muscular: Cuádriceps (cara anterior del muslo delantero)
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: 'M 8 -7 C 19 -10, 35 -9, 46 -4 C 46 1, 35 3, 21 2 C 11 1, 6 -2, 8 -7 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const quadFibers = svgEl('path', {
			d: 'M 12 -5 Q 27 -7 42 -3 M 15 -2 Q 28 -3 40 -1',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		quadGroup.append(quadShape, quadFibers);

		// Brazo delantero sosteniendo mancuerna (cuelga en vertical desde el hombro)
		const arm = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y - TORSO_LEN,
			x2: HIP_TOP.x,
			y2: HIP_TOP.y,
			stroke: '#2c2c2c',
			'stroke-width': 7.5,
			'stroke-linecap': 'round',
		});

		// Mancuerna
		const dumbbell = svgEl('g', { id: 'bulgarian-dumbbell' });
		dumbbell.append(
			svgEl('line', {
				x1: -10,
				y1: 0,
				x2: 10,
				y2: 0,
				stroke: '#a8a8a8',
				'stroke-width': 3,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: -14,
				y: -7,
				width: 6,
				height: 14,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 8,
				y: -7,
				width: 6,
				height: 14,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.2,
			}),
		);

		// Articulaciones
		const hipJoint = svgEl('circle', {
			cx: HIP_TOP.x,
			cy: HIP_TOP.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const frontKneeJoint = svgEl('circle', {
			cx: HIP_TOP.x,
			cy: HIP_TOP.y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			rearThigh,
			rearShin,
			rearFoot,
			torso,
			torsoBone,
			head,
			frontThigh,
			frontThighBone,
			gluteGroup,
			quadGroup,
			frontShin,
			frontShinBone,
			frontFoot,
			hipJoint,
			frontKneeJoint,
			arm,
			dumbbell,
		);
		svg.append(athlete);

		// ---------- 4. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · UNILATERAL · GLÚTEO + CUÁDRICEPS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const hip: Vec2 = {
					x: lerp(HIP_TOP.x, HIP_BOTTOM.x, depth),
					y: lerp(HIP_TOP.y, HIP_BOTTOM.y, depth),
				};

				// Ligera inclinación del torso hacia delante (12° arriba -> 22° abajo para énfasis en glúteo)
				const leanRad = lerp(0.21, 0.38, depth);
				const shoulder: Vec2 = {
					x: hip.x + Math.sin(leanRad) * TORSO_LEN,
					y: hip.y - Math.cos(leanRad) * TORSO_LEN,
				};

				// 2-bone IK para pierna delantera (rodilla hacia delante/derecha: bendDir = -1)
				const { joint: frontKnee } = solve2BoneIK(hip, FRONT_ANKLE, THIGH_LEN, SHIN_LEN, -1);
				// 2-bone IK para pierna trasera (rodilla baja hacia el suelo: bendDir = -1)
				const { joint: rearKnee } = solve2BoneIK(hip, REAR_ANKLE, THIGH_LEN, SHIN_LEN, -1);

				setAttrs(rearThigh, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: rearKnee.x.toFixed(1),
					y2: rearKnee.y.toFixed(1),
				});
				setAttrs(rearShin, {
					x1: rearKnee.x.toFixed(1),
					y1: rearKnee.y.toFixed(1),
					x2: REAR_ANKLE.x,
					y2: REAR_ANKLE.y,
				});

				setAttrs(torso, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: shoulder.x.toFixed(1),
					y2: shoulder.y.toFixed(1),
				});
				setAttrs(torsoBone, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: shoulder.x.toFixed(1),
					y2: shoulder.y.toFixed(1),
				});
				setAttrs(head, {
					cx: (shoulder.x + Math.sin(leanRad) * 16).toFixed(1),
					cy: (shoulder.y - Math.cos(leanRad) * 16).toFixed(1),
				});

				setAttrs(frontThigh, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: frontKnee.x.toFixed(1),
					y2: frontKnee.y.toFixed(1),
				});
				setAttrs(frontThighBone, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: frontKnee.x.toFixed(1),
					y2: frontKnee.y.toFixed(1),
				});
				setAttrs(frontShin, {
					x1: frontKnee.x.toFixed(1),
					y1: frontKnee.y.toFixed(1),
					x2: FRONT_ANKLE.x,
					y2: FRONT_ANKLE.y,
				});
				setAttrs(frontShinBone, {
					x1: frontKnee.x.toFixed(1),
					y1: frontKnee.y.toFixed(1),
					x2: FRONT_ANKLE.x,
					y2: FRONT_ANKLE.y,
				});

				setAttrs(hipJoint, { cx: hip.x.toFixed(1), cy: hip.y.toFixed(1) });
				setAttrs(frontKneeJoint, { cx: frontKnee.x.toFixed(1), cy: frontKnee.y.toFixed(1) });

				// Brazo y mancuerna colgando en vertical desde el hombro
				const handX = shoulder.x + 2;
				const handY = shoulder.y + 46;
				setAttrs(arm, {
					x1: shoulder.x.toFixed(1),
					y1: (shoulder.y + 4).toFixed(1),
					x2: handX.toFixed(1),
					y2: handY.toFixed(1),
				});
				dumbbell.setAttribute('transform', `translate(${handX.toFixed(1)} ${(handY + 2).toFixed(1)})`);

				// Resaltado muscular: glúteo en cadera y cuádriceps a lo largo del muslo delantero
				gluteGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${((leanRad * 180) / Math.PI).toFixed(1)})`,
				);
				const thighDeg = (Math.atan2(frontKnee.y - hip.y, frontKnee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighDeg.toFixed(1)})`,
				);

				// Activación muscular
				const boost = phase.id === 'concentric' ? 0.16 : phase.id === 'bottom' ? 0.14 : 0;
				const activation = clamp(0.2 + depth * 0.68 + boost, 0.2, 1);
				const fillOp = (0.18 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.05).toFixed(2);
				const fiberOp = (0.2 + activation * 0.64).toFixed(2);

				gluteShape.setAttribute('fill-opacity', fillOp);
				gluteShape.setAttribute('stroke-width', strokeW);
				gluteFibers.setAttribute('stroke-opacity', fiberOp);
				quadShape.setAttribute('fill-opacity', fillOp);
				quadShape.setAttribute('stroke-width', strokeW);
				quadFibers.setAttribute('stroke-opacity', fiberOp);

				// Vector de fuerza vertical
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(284 ${(hip.y + 8).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'bottom');
			},
		};
	},
};
