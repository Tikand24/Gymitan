import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	svgEl,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista frontal de pie, agarre neutro con mancuernas a los costados)
const CENTER_X = 190;
const SHOULDER_HALF_W = 28;
const SHOULDER_Y_BOTTOM = 86;
const SHOULDER_Y_TOP = 68;

const ARM_LEN = 69;
const HAND_HALF_W = 36;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.38,
		cue: 'Eleva los hombros verticalmente hacia las orejas con las mancuernas colgadas a los costados.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.56,
		cue: 'Aprieta el trapecio superior en el punto más alto sin flexionar los codos ni adelantar la cabeza.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende las mancuernas despacio resistiendo la gravedad en línea vertical pura.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.88,
		end: 1.0,
		cue: 'Deja que el peso deprima ligeramente las escápulas abajo manteniendo el core activado.',
		emphasis: 'neutral',
	},
];

/** 0 = hombros abajo estirados, 1 = encogimiento máximo */
function computeShrug(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const encogimientosMancuernasAnimation: ExerciseAnimation = {
	id: 'encogimientos-mancuernas',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de encogimientos de hombros con mancuernas en agarre neutro en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías verticales de elevación ----------
		svg.append(
			svgEl('line', {
				x1: CENTER_X - HAND_HALF_W,
				y1: SHOULDER_Y_TOP + ARM_LEN - 10,
				x2: CENTER_X - HAND_HALF_W,
				y2: SHOULDER_Y_BOTTOM + ARM_LEN + 10,
				stroke: accentColor,
				'stroke-opacity': 0.32,
				'stroke-width': 1.2,
				'stroke-dasharray': '3 3',
			}),
			svgEl('line', {
				x1: CENTER_X + HAND_HALF_W,
				y1: SHOULDER_Y_TOP + ARM_LEN - 10,
				x2: CENTER_X + HAND_HALF_W,
				y2: SHOULDER_Y_BOTTOM + ARM_LEN + 10,
				stroke: accentColor,
				'stroke-opacity': 0.32,
				'stroke-width': 1.2,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-db-shrug' });
		athlete.append(
			// Piernas firmes
			svgEl('path', {
				d: `M ${CENTER_X - 11} 142 L ${CENTER_X - 14} 180 L ${CENTER_X - 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 11} 142 L ${CENTER_X + 14} 180 L ${CENTER_X + 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 11} 142 L ${CENTER_X - 14} 180 L ${CENTER_X - 15} 214`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 11} 142 L ${CENTER_X + 14} 180 L ${CENTER_X + 15} 214`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			// Pies
			svgEl('rect', {
				x: CENTER_X - 23,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 8,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			// Torso
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 84`,
					`C ${CENTER_X - 14} 78, ${CENTER_X + 14} 78, ${CENTER_X + 24} 84`,
					`C ${CENTER_X + 24} 106, ${CENTER_X + 19} 126, ${CENTER_X + 16} 144`,
					`L ${CENTER_X - 16} 144`,
					`C ${CENTER_X - 19} 126, ${CENTER_X - 24} 106, ${CENTER_X - 24} 84 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: CENTER_X,
				y1: 62,
				x2: CENTER_X,
				y2: 80,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: 50,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.36)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 3. Resaltado muscular dinámico: TRAPECIO SUPERIOR ----------
		const trapGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const trapShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const trapFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		trapGroup.append(trapShape, trapFibers);
		athlete.append(trapGroup);

		// ---------- 4. Brazos + mancuernas pesadas en agarre neutro ----------
		const armsGroup = svgEl('g', { id: 'db-shrug-arms' });

		function createSideArm() {
			const limb = svgEl('line', {
				stroke: '#2a2a2a',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			});
			const bone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.44)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
				r: 3.1,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.35,
			});
			const elbowJoint = svgEl('circle', {
				r: 2.6,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.55)',
				'stroke-width': 1.1,
			});
			armsGroup.append(limb, bone, shoulderJoint, elbowJoint);
			return { limb, bone, shoulderJoint, elbowJoint };
		}

		const leftArm = createSideArm();
		const rightArm = createSideArm();

		function createNeutralDumbbell() {
			const g = svgEl('g');
			// Vista frontal de mancuerna en agarre neutro (cara hexagonal frontal + núcleo)
			g.append(
				svgEl('polygon', {
					points: '-8,-11 8,-11 12,0 8,11 -8,11 -12,0',
					fill: '#232323',
					stroke: '#abd600',
					'stroke-width': 1.3,
				}),
				svgEl('polygon', {
					points: '-5,-7 5,-7 7.5,0 5,7 -5,7 -7.5,0',
					fill: '#1b1b1b',
					stroke: 'rgba(229,226,225,0.28)',
					'stroke-width': 0.9,
				}),
				svgEl('circle', {
					cx: 0,
					cy: 0,
					r: 2.4,
					fill: '#a8a8a8',
				}),
			);
			return g;
		}

		const leftDumbbell = createNeutralDumbbell();
		const rightDumbbell = createNeutralDumbbell();

		svg.append(athlete, armsGroup, leftDumbbell, rightDumbbell);

		// ---------- 5. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -12,
			x2: 0,
			y2: 12,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -5 L 0 -13 L 5 -5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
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
		viewTag.textContent = 'VISTA FRONTAL · MANCUERNAS · TRAPECIO SUPERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const shrug = computeShrug(t);
				const shoulderY = lerp(SHOULDER_Y_BOTTOM, SHOULDER_Y_TOP, shrug);
				const handY = shoulderY + ARM_LEN;
				const elbowY = shoulderY + ARM_LEN * 0.48;

				const neckY = 66;
				const peakCurveY = lerp(77, 62, shrug);
				trapShape.setAttribute(
					'd',
					[
						`M ${CENTER_X - 6} ${neckY}`,
						`Q ${CENTER_X - 18} ${peakCurveY.toFixed(1)} ${CENTER_X - SHOULDER_HALF_W} ${shoulderY.toFixed(1)}`,
						`L ${CENTER_X - 22} ${(shoulderY + 9).toFixed(1)}`,
						`Q ${CENTER_X} ${(shoulderY + 4).toFixed(1)} ${CENTER_X + 22} ${(shoulderY + 9).toFixed(1)}`,
						`L ${CENTER_X + SHOULDER_HALF_W} ${shoulderY.toFixed(1)}`,
						`Q ${CENTER_X + 18} ${peakCurveY.toFixed(1)} ${CENTER_X + 6} ${neckY} Z`,
					].join(' '),
				);
				trapFibers.setAttribute(
					'd',
					[
						`M ${CENTER_X - 7} ${neckY + 3} Q ${CENTER_X - 16} ${(peakCurveY + 3).toFixed(1)} ${CENTER_X - 24} ${(shoulderY + 2).toFixed(1)}`,
						`M ${CENTER_X + 7} ${neckY + 3} Q ${CENTER_X + 16} ${(peakCurveY + 3).toFixed(1)} ${CENTER_X + 24} ${(shoulderY + 2).toFixed(1)}`,
					].join(' '),
				);

				const applyArm = (arm: typeof leftArm, sign: -1 | 1) => {
					const sx = CENTER_X + sign * SHOULDER_HALF_W;
					const hx = CENTER_X + sign * HAND_HALF_W;
					const ex = lerp(sx, hx, 0.5);
					setAttrs(arm.limb, { x1: sx, y1: shoulderY, x2: hx, y2: handY });
					setAttrs(arm.bone, { x1: sx, y1: shoulderY, x2: hx, y2: handY });
					setAttrs(arm.shoulderJoint, { cx: sx, cy: shoulderY });
					setAttrs(arm.elbowJoint, { cx: ex, cy: elbowY });
				};

				applyArm(leftArm, -1);
				applyArm(rightArm, 1);

				leftDumbbell.setAttribute(
					'transform',
					`translate(${CENTER_X - HAND_HALF_W} ${handY.toFixed(2)})`,
				);
				rightDumbbell.setAttribute(
					'transform',
					`translate(${CENTER_X + HAND_HALF_W} ${handY.toFixed(2)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + shrug * 0.66 + peakBoost, 0.22, 1);
				trapShape.setAttribute('fill-opacity', (0.22 + activation * 0.66).toFixed(2));
				trapShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				trapFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(310 ${(shoulderY + 26).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
					);
					arrowShaft.setAttribute('stroke', color);
					arrowHead.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
