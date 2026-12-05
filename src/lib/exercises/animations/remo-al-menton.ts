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

// Geometría biomecánica (vista frontal de pie, barra Z pegada al cuerpo)
const CENTER_X = 190;
const SHOULDER_HALF_W = 27;
const SHOULDER_Y_BASE = 84;

const HAND_HALF_W = 24;
const BAR_Y_BOTTOM = 152;
const BAR_Y_TOP = 100;

const ELBOW_BOTTOM: Vec2 = { x: 31, y: 118 };
const ELBOW_TOP: Vec2 = { x: 56, y: 74 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN VERTICAL',
		start: 0,
		end: 0.42,
		cue: 'Eleva la barra Z rozando el torso liderando el movimiento con los codos hacia afuera y arriba.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CIMA ESTERNAL',
		start: 0.42,
		end: 0.56,
		cue: 'Detén la barra a la altura del pecho superior manteniendo siempre los codos más altos que las muñecas.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende la barra pegada al cuerpo con control sin balancear la zona lumbar.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'POSICIÓN INICIAL',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén una ligera tensión en trapecios y deltoides laterales antes de iniciar la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = barra frente a muslos, 1 = barra a la altura del pecho/esternón con codos altos */
function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const remoAlMentonAnimation: ExerciseAnimation = {
	id: 'remo-al-menton',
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
			'Animación biomecánica de remo al mentón con barra Z en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guía vertical de recorrido de la barra ----------
		svg.append(
			svgEl('line', {
				x1: CENTER_X,
				y1: BAR_Y_TOP,
				x2: CENTER_X,
				y2: BAR_Y_BOTTOM,
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: BAR_Y_TOP,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-upright-row' });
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

		// ---------- 3. Resaltado muscular: TRAPECIO SUPERIOR + DELTOIDES LATERAL ----------
		const muscleGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const trapShape = svgEl('path', {
			d: [
				`M ${CENTER_X - 6} 67`,
				`Q ${CENTER_X - 18} 74 ${CENTER_X - 27} 82`,
				`L ${CENTER_X - 21} 91`,
				`Q ${CENTER_X} 86 ${CENTER_X + 21} 91`,
				`L ${CENTER_X + 27} 82`,
				`Q ${CENTER_X + 18} 74 ${CENTER_X + 6} 67 Z`,
			].join(' '),
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const leftDelt = svgEl('path', {
			d: `M ${CENTER_X - 24} 80 C ${CENTER_X - 33} 81, ${CENTER_X - 35} 92, ${CENTER_X - 29} 100 C ${CENTER_X - 24} 98, ${CENTER_X - 22} 89, ${CENTER_X - 24} 80 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const rightDelt = svgEl('path', {
			d: `M ${CENTER_X + 24} 80 C ${CENTER_X + 33} 81, ${CENTER_X + 35} 92, ${CENTER_X + 29} 100 C ${CENTER_X + 24} 98, ${CENTER_X + 22} 89, ${CENTER_X + 24} 80 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const muscleFibers = svgEl('path', {
			d: [
				`M ${CENTER_X - 7} 71 Q ${CENTER_X - 16} 77 ${CENTER_X - 24} 83`,
				`M ${CENTER_X + 7} 71 Q ${CENTER_X + 16} 77 ${CENTER_X + 24} 83`,
				`M ${CENTER_X - 28} 84 L ${CENTER_X - 30} 96`,
				`M ${CENTER_X + 28} 84 L ${CENTER_X + 30} 96`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		muscleGroup.append(trapShape, leftDelt, rightDelt, muscleFibers);
		athlete.append(muscleGroup);

		// ---------- 4. Brazos articulados (codos lideran por encima de las manos) ----------
		const armsGroup = svgEl('g', { id: 'upright-row-arms' });

		function createArm() {
			const upper = svgEl('line', {
				stroke: '#2c2c2c',
				'stroke-width': 10,
				'stroke-linecap': 'round',
			});
			const upperBone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const fore = svgEl('line', {
				stroke: '#292929',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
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
			armsGroup.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint);
			return { upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint };
		}

		const leftArm = createArm();
		const rightArm = createArm();

		// ---------- 5. Barra Z (EZ bar) con discos ----------
		const ezBar = svgEl('g', { id: 'upright-row-ezbar' });
		ezBar.append(
			// Curvatura característica de barra Z
			svgEl('path', {
				d: 'M -64 0 L -38 0 L -28 -4 L -14 3 L 0 -3 L 14 3 L 28 -4 L 38 0 L 64 0',
				fill: 'none',
				stroke: '#a2a2a2',
				'stroke-width': 3.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Discos
			svgEl('rect', {
				x: -60,
				y: -14,
				width: 7,
				height: 28,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
			svgEl('rect', {
				x: 53,
				y: -14,
				width: 7,
				height: 28,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
			// Puños
			svgEl('rect', {
				x: -HAND_HALF_W - 5,
				y: -5,
				width: 10,
				height: 8.5,
				rx: 2.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
			svgEl('rect', {
				x: HAND_HALF_W - 5,
				y: -5,
				width: 10,
				height: 8.5,
				rx: 2.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
		);

		svg.append(athlete, armsGroup, ezBar);

		// ---------- 6. Vector de fuerza vertical ----------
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

		// ---------- 7. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL · BARRA Z · TRAPECIO Y DELTOIDES';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const barY = lerp(BAR_Y_BOTTOM, BAR_Y_TOP, pull);
				const shoulderY = SHOULDER_Y_BASE - pull * 4.5;

				const elbowOffsetX = lerp(ELBOW_BOTTOM.x, ELBOW_TOP.x, pull) + Math.sin(pull * Math.PI) * 4;
				const elbowY = lerp(ELBOW_BOTTOM.y, ELBOW_TOP.y, pull);

				const applyArm = (arm: typeof leftArm, sign: -1 | 1) => {
					const shoulder: Vec2 = { x: CENTER_X + sign * SHOULDER_HALF_W, y: shoulderY };
					const elbow: Vec2 = { x: CENTER_X + sign * elbowOffsetX, y: elbowY };
					const hand: Vec2 = { x: CENTER_X + sign * HAND_HALF_W, y: barY };

					setAttrs(arm.upper, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
					setAttrs(arm.upperBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
					setAttrs(arm.fore, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
					setAttrs(arm.foreBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
					setAttrs(arm.shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
					setAttrs(arm.elbowJoint, { cx: elbow.x, cy: elbow.y });
				};

				applyArm(leftArm, -1);
				applyArm(rightArm, 1);

				ezBar.setAttribute('transform', `translate(${CENTER_X} ${barY.toFixed(2)})`);

				const peakBoost = phase.id === 'peak' ? 0.17 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + pull * 0.67 + peakBoost, 0.22, 1);
				const fillOp = (0.2 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.05).toFixed(2);
				trapShape.setAttribute('fill-opacity', fillOp);
				leftDelt.setAttribute('fill-opacity', fillOp);
				rightDelt.setAttribute('fill-opacity', fillOp);
				trapShape.setAttribute('stroke-width', strokeW);
				leftDelt.setAttribute('stroke-width', strokeW);
				rightDelt.setAttribute('stroke-width', strokeW);
				muscleFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(310 ${(barY - 6).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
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
