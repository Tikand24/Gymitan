import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista frontal de pie, abducción bilateral en plano escapular)
const CX = 186;
const SHOULDER_L: Vec2 = { x: CX - 24, y: 84 };
const SHOULDER_R: Vec2 = { x: CX + 24, y: 84 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Ángulo de abducción del brazo respecto a la vertical hacia abajo (0° = pegado al costado, 86° = horizontal)
const START_ABD_DEG = 10;
const END_ABD_DEG = 86;
const ELBOW_BEND_DEG = 14; // ligera flexión fija del codo

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.42,
		cue: 'Eleva las mancuernas hacia los costados guiando con los codos y hombros bajos, sin balanceo.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa breve a la altura de los hombros (90°) con muñecas neutras y trapecios relajados.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende las mancuernas lentamente resistiendo la gravedad para maximizar el estímulo lateral.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'TENSIÓN BASE',
		start: 0.9,
		end: 1.0,
		cue: 'Detén el descenso justo antes de descansar sobre los muslos para no perder tensión.',
		emphasis: 'neutral',
	},
];

/** 0 = brazos abajo a los costados, 1 = brazos elevados en cruz */
function computeRaise(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

function armPoints(shoulder: Vec2, side: -1 | 1, abdDeg: number): { elbow: Vec2; hand: Vec2 } {
	const rad1 = (abdDeg * Math.PI) / 180;
	const elbow: Vec2 = {
		x: shoulder.x + side * Math.sin(rad1) * UPPER_ARM_LEN,
		y: shoulder.y + Math.cos(rad1) * UPPER_ARM_LEN,
	};
	const rad2 = ((abdDeg + ELBOW_BEND_DEG) * Math.PI) / 180;
	const hand: Vec2 = {
		x: elbow.x + side * Math.sin(rad2) * FOREARM_LEN,
		y: elbow.y + Math.cos(rad2) * FOREARM_LEN,
	};
	return { elbow, hand };
}

export const elevacionesLateralesMancuernasAnimation: ExerciseAnimation = {
	id: 'elevaciones-laterales-mancuernas',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de elevaciones laterales con mancuernas en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías de arco lateral bilaterales ----------
		const startL = armPoints(SHOULDER_L, -1, START_ABD_DEG).hand;
		const endL = armPoints(SHOULDER_L, -1, END_ABD_DEG).hand;
		const startR = armPoints(SHOULDER_R, 1, START_ABD_DEG).hand;
		const endR = armPoints(SHOULDER_R, 1, END_ABD_DEG).hand;
		const arcR = UPPER_ARM_LEN + FOREARM_LEN - 2;

		svg.append(
			svgEl('path', {
				d: `M ${startL.x.toFixed(1)} ${startL.y.toFixed(1)} A ${arcR} ${arcR} 0 0 1 ${endL.x.toFixed(1)} ${endL.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${startR.x.toFixed(1)} ${startR.y.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${endR.x.toFixed(1)} ${endR.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			// Línea horizontal de referencia a altura de hombros
			svgEl('line', {
				x1: endL.x - 10,
				y1: SHOULDER_L.y,
				x2: endR.x + 10,
				y2: SHOULDER_R.y,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			svgEl('circle', { cx: endL.x, cy: endL.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
			svgEl('circle', { cx: endR.x, cy: endR.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 2. Silueta frontal del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-lateral-raise' });

		// Piernas firmes al ancho de caderas
		athlete.append(
			svgEl('path', {
				d: `M ${CX - 11} 142 L ${CX - 14} 180 L ${CX - 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CX + 11} 142 L ${CX + 14} 180 L ${CX + 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pies
			svgEl('rect', {
				x: CX - 24,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX + 8,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			// Torso frontal (hombros anchos hacia cintura)
			svgEl('path', {
				d: [
					`M ${CX - 26} 80`,
					`C ${CX - 16} 73, ${CX + 16} 73, ${CX + 26} 80`,
					`L ${CX + 19} 142`,
					`C ${CX + 12} 147, ${CX - 12} 147, ${CX - 19} 142 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('rect', {
				x: CX - 5,
				y: 63,
				width: 10,
				height: 13,
				rx: 3,
				fill: '#282828',
			}),
			svgEl('circle', {
				cx: CX,
				cy: 52,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 3. Resaltado muscular bilateral: Deltoides lateral ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltL = svgEl('path', {
			d: `M ${SHOULDER_L.x + 3} 76 C ${SHOULDER_L.x - 8} 76, ${SHOULDER_L.x - 13} 85, ${SHOULDER_L.x - 8} 96 C ${SHOULDER_L.x - 2} 95, ${SHOULDER_L.x + 2} 89, ${SHOULDER_L.x + 3} 76 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltR = svgEl('path', {
			d: `M ${SHOULDER_R.x - 3} 76 C ${SHOULDER_R.x + 8} 76, ${SHOULDER_R.x + 13} 85, ${SHOULDER_R.x + 8} 96 C ${SHOULDER_R.x + 2} 95, ${SHOULDER_R.x - 2} 89, ${SHOULDER_R.x - 3} 76 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: `M ${SHOULDER_L.x - 2} 80 Q ${SHOULDER_L.x - 7} 86 ${SHOULDER_L.x - 5} 93 M ${SHOULDER_R.x + 2} 80 Q ${SHOULDER_R.x + 7} 86 ${SHOULDER_R.x + 5} 93`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		deltGroup.append(deltL, deltR, deltFibers);
		athlete.append(deltGroup);

		// ---------- 4. Brazos bilaterales + mancuernas ----------
		function createSideArm(shoulder: Vec2) {
			const upper = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#2c2c2c',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			});
			const upperBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const fore = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#292929',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.15,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 3,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.15,
			});
			const elbowJoint = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 2.9,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.25,
			});
			// Mancuerna vista frontal (eje + dos cabezales)
			const dumbbell = svgEl('g');
			dumbbell.append(
				svgEl('line', {
					x1: -11,
					y1: 0,
					x2: 11,
					y2: 0,
					stroke: '#e5e2e1',
					'stroke-width': 2.5,
					'stroke-linecap': 'round',
				}),
				svgEl('rect', {
					x: -14,
					y: -6,
					width: 6,
					height: 12,
					rx: 1.5,
					fill: '#1a1a1a',
					stroke: 'rgba(229,226,225,0.7)',
					'stroke-width': 1.2,
				}),
				svgEl('rect', {
					x: 8,
					y: -6,
					width: 6,
					height: 12,
					rx: 1.5,
					fill: '#1a1a1a',
					stroke: 'rgba(229,226,225,0.7)',
					'stroke-width': 1.2,
				}),
			);
			athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, dumbbell);
			return { upper, upperBone, fore, foreBone, elbowJoint, dumbbell };
		}

		const armL = createSideArm(SHOULDER_L);
		const armR = createSideArm(SHOULDER_R);
		svg.append(athlete);

		// ---------- 5. Vectores de fuerza tangenciales ----------
		const forceGroup = svgEl('g', { opacity: 0 });
		const arrowL = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const arrowR = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceGroup.append(arrowL, arrowR);
		svg.append(forceGroup);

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
		viewTag.textContent = 'VISTA FRONTAL · ABDUCCIÓN LATERAL · DELTOIDES LATERAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const abdDeg = lerp(START_ABD_DEG, END_ABD_DEG, raise);

				const pL = armPoints(SHOULDER_L, -1, abdDeg);
				const pR = armPoints(SHOULDER_R, 1, abdDeg);

				setAttrs(armL.upper, { x2: pL.elbow.x, y2: pL.elbow.y });
				setAttrs(armL.upperBone, { x2: pL.elbow.x, y2: pL.elbow.y });
				setAttrs(armL.fore, { x1: pL.elbow.x, y1: pL.elbow.y, x2: pL.hand.x, y2: pL.hand.y });
				setAttrs(armL.foreBone, { x1: pL.elbow.x, y1: pL.elbow.y, x2: pL.hand.x, y2: pL.hand.y });
				setAttrs(armL.elbowJoint, { cx: pL.elbow.x, cy: pL.elbow.y });
				armL.dumbbell.setAttribute(
					'transform',
					`translate(${pL.hand.x.toFixed(1)} ${pL.hand.y.toFixed(1)}) rotate(${(90 - abdDeg).toFixed(1)})`,
				);

				setAttrs(armR.upper, { x2: pR.elbow.x, y2: pR.elbow.y });
				setAttrs(armR.upperBone, { x2: pR.elbow.x, y2: pR.elbow.y });
				setAttrs(armR.fore, { x1: pR.elbow.x, y1: pR.elbow.y, x2: pR.hand.x, y2: pR.hand.y });
				setAttrs(armR.foreBone, { x1: pR.elbow.x, y1: pR.elbow.y, x2: pR.hand.x, y2: pR.hand.y });
				setAttrs(armR.elbowJoint, { cx: pR.elbow.x, cy: pR.elbow.y });
				armR.dumbbell.setAttribute(
					'transform',
					`translate(${pR.hand.x.toFixed(1)} ${pR.hand.y.toFixed(1)}) rotate(${(abdDeg - 90).toFixed(1)})`,
				);

				// Activación muscular (deltoides lateral al máximo en horizontal)
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.16 + raise * 0.74 + peakBoost, 0.16, 1);
				const fillOp = (0.18 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				deltL.setAttribute('fill-opacity', fillOp);
				deltR.setAttribute('fill-opacity', fillOp);
				deltL.setAttribute('stroke-width', strokeW);
				deltR.setAttribute('stroke-width', strokeW);
				deltFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vectores tangenciales
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const rad = (abdDeg * Math.PI) / 180;
					const rArrow = arcR + 14;
					const posL: Vec2 = {
						x: SHOULDER_L.x - Math.sin(rad) * rArrow,
						y: SHOULDER_L.y + Math.cos(rad) * rArrow,
					};
					const posR: Vec2 = {
						x: SHOULDER_R.x + Math.sin(rad) * rArrow,
						y: SHOULDER_R.y + Math.cos(rad) * rArrow,
					};
					const angL = isConc ? abdDeg - 180 : abdDeg;
					const angR = isConc ? -abdDeg : 180 - abdDeg;
					arrowL.setAttribute(
						'transform',
						`translate(${posL.x.toFixed(1)} ${posL.y.toFixed(1)}) rotate(${angL.toFixed(1)})`,
					);
					arrowR.setAttribute(
						'transform',
						`translate(${posR.x.toFixed(1)} ${posR.y.toFixed(1)}) rotate(${angR.toFixed(1)})`,
					);
					arrowL.setAttribute('stroke', color);
					arrowR.setAttribute('stroke', color);
					forceGroup.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceGroup.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
