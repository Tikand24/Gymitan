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

// Geometría biomecánica (vista frontal sentado en banco a 85°, press con mancuernas)
const CENTER_X = 190;
const SHOULDER_HALF_W = 25;
const SHOULDER_Y = 98;

const UPPER_ARM_LEN = 34;
const FOREARM_LEN = 32;

// Manos desde altura de orejas hasta extensión controlada arriba sin chocar las mancuernas
const HAND_BOTTOM_DX = 52;
const HAND_BOTTOM_Y = 82;
const HAND_TOP_DX = 30;
const HAND_TOP_Y = 34;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EMPUJE VERTICAL',
		start: 0,
		end: 0.4,
		cue: 'Empuja las mancuernas hacia arriba siguiendo un ligero arco convergente con los codos en plano escapular.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'EXTENSIÓN',
		start: 0.4,
		end: 0.54,
		cue: 'Detente justo antes de chocar las mancuernas arriba manteniendo tensión constante en los deltoides.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.54,
		end: 0.88,
		cue: 'Desciende con control hasta la altura de las orejas manteniendo la espalda pegada al respaldo.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'BASE',
		start: 0.88,
		end: 1.0,
		cue: 'Antebrazos verticales bajo las muñecas, abdomen firme y hombros estables antes de subir.',
		emphasis: 'neutral',
	},
];

/** 0 = mancuernas a altura de orejas, 1 = extensión superior sin chocar */
function computePress(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.54) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.54) / 0.34);
	return 0;
}

export const pressHombrosSentadoMancuernasAnimation: ExerciseAnimation = {
	id: 'press-hombros-sentado-mancuernas',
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
			'Animación biomecánica de press de hombros sentado con mancuernas en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco vertical a 85° ----------
		const bench = svgEl('g', { id: 'seated-press-bench' });
		bench.append(
			// Respaldo vertical
			svgEl('rect', {
				x: CENTER_X - 18,
				y: 78,
				width: 36,
				height: 84,
				rx: 4,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.1,
			}),
			// Soporte central
			svgEl('rect', {
				x: CENTER_X - 5,
				y: 168,
				width: 10,
				height: FLOOR_Y - 168,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Base del banco
			svgEl('rect', {
				x: CENTER_X - 28,
				y: FLOOR_Y - 6,
				width: 56,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: CENTER_X - 28,
				y: 162,
				width: 56,
				height: 8,
				rx: 2,
				fill: '#2c2c2c',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guías de trayectoria convergente ----------
		svg.append(
			svgEl('path', {
				d: `M ${CENTER_X - HAND_BOTTOM_DX} ${HAND_BOTTOM_Y} Q ${CENTER_X - 46} 54 ${CENTER_X - HAND_TOP_DX} ${HAND_TOP_Y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + HAND_BOTTOM_DX} ${HAND_BOTTOM_Y} Q ${CENTER_X + 46} 54 ${CENTER_X + HAND_TOP_DX} ${HAND_TOP_Y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
		);

		// ---------- 3. Silueta del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-seated-db-press' });
		athlete.append(
			// Piernas firmes y abiertas para estabilidad
			svgEl('path', {
				d: `M ${CENTER_X - 13} 160 L ${CENTER_X - 22} 188 L ${CENTER_X - 22} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 160 L ${CENTER_X + 22} 188 L ${CENTER_X + 22} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 13} 160 L ${CENTER_X - 22} 188 L ${CENTER_X - 22} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 160 L ${CENTER_X + 22} 188 L ${CENTER_X + 22} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: CENTER_X - 29,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 14,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			// Torso apoyado
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 96`,
					`C ${CENTER_X - 14} 90, ${CENTER_X + 14} 90, ${CENTER_X + 24} 96`,
					`C ${CENTER_X + 23} 118, ${CENTER_X + 18} 142, ${CENTER_X + 15} 162`,
					`L ${CENTER_X - 15} 162`,
					`C ${CENTER_X - 18} 142, ${CENTER_X - 23} 118, ${CENTER_X - 24} 96 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: CENTER_X,
				y1: 78,
				x2: CENTER_X,
				y2: 92,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: 67,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.36)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: DELTOIDES ANTERIOR bilateral ----------
		const deltsGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const leftDelt = svgEl('path', {
			d: `M ${CENTER_X - 22} 92 C ${CENTER_X - 32} 93, ${CENTER_X - 34} 104, ${CENTER_X - 27} 112 C ${CENTER_X - 21} 110, ${CENTER_X - 19} 101, ${CENTER_X - 22} 92 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rightDelt = svgEl('path', {
			d: `M ${CENTER_X + 22} 92 C ${CENTER_X + 32} 93, ${CENTER_X + 34} 104, ${CENTER_X + 27} 112 C ${CENTER_X + 21} 110, ${CENTER_X + 19} 101, ${CENTER_X + 22} 92 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const deltFibers = svgEl('path', {
			d: [
				`M ${CENTER_X - 25} 96 Q ${CENTER_X - 28} 102 ${CENTER_X - 27} 109`,
				`M ${CENTER_X + 25} 96 Q ${CENTER_X + 28} 102 ${CENTER_X + 27} 109`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		deltsGroup.append(leftDelt, rightDelt, deltFibers);
		athlete.append(deltsGroup);

		// ---------- 5. Brazos articulados (2-bone IK simétrico) ----------
		const armsGroup = svgEl('g', { id: 'seated-press-arms' });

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
				r: 3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.3,
			});
			armsGroup.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint);
			return { upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint };
		}

		const leftArm = createArm();
		const rightArm = createArm();

		function createDumbbell() {
			const g = svgEl('g');
			g.append(
				svgEl('line', {
					x1: -14,
					y1: 0,
					x2: 14,
					y2: 0,
					stroke: '#a8a8a8',
					'stroke-width': 3.2,
					'stroke-linecap': 'round',
				}),
				svgEl('rect', {
					x: -18,
					y: -8,
					width: 6.5,
					height: 16,
					rx: 2,
					fill: '#232323',
					stroke: '#abd600',
					'stroke-width': 1.2,
				}),
				svgEl('rect', {
					x: 11.5,
					y: -8,
					width: 6.5,
					height: 16,
					rx: 2,
					fill: '#232323',
					stroke: '#abd600',
					'stroke-width': 1.2,
				}),
				svgEl('rect', {
					x: -5,
					y: -3.5,
					width: 10,
					height: 7,
					rx: 2,
					fill: '#222222',
					stroke: 'rgba(229,226,225,0.45)',
					'stroke-width': 1,
				}),
			);
			return g;
		}

		const leftDb = createDumbbell();
		const rightDb = createDumbbell();

		svg.append(athlete, armsGroup, leftDb, rightDb);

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
		viewTag.textContent = 'VISTA FRONTAL · BANCO 85° · DELTOIDES ANTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const press = computePress(t);
				const handDx = lerp(HAND_BOTTOM_DX, HAND_TOP_DX, press);
				const handY = lerp(HAND_BOTTOM_Y, HAND_TOP_Y, press);

				const leftShoulder: Vec2 = { x: CENTER_X - SHOULDER_HALF_W, y: SHOULDER_Y };
				const rightShoulder: Vec2 = { x: CENTER_X + SHOULDER_HALF_W, y: SHOULDER_Y };
				const leftHand: Vec2 = { x: CENTER_X - handDx, y: handY };
				const rightHand: Vec2 = { x: CENTER_X + handDx, y: handY };

				const leftIK = solve2BoneIK(leftShoulder, leftHand, UPPER_ARM_LEN, FOREARM_LEN, -1);
				const rightIK = solve2BoneIK(rightShoulder, rightHand, UPPER_ARM_LEN, FOREARM_LEN, 1);

				const applyArm = (
					arm: typeof leftArm,
					shoulder: Vec2,
					ik: { joint: Vec2; end: Vec2 },
				) => {
					setAttrs(arm.upper, { x1: shoulder.x, y1: shoulder.y, x2: ik.joint.x, y2: ik.joint.y });
					setAttrs(arm.upperBone, {
						x1: shoulder.x,
						y1: shoulder.y,
						x2: ik.joint.x,
						y2: ik.joint.y,
					});
					setAttrs(arm.fore, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
					setAttrs(arm.foreBone, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
					setAttrs(arm.shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
					setAttrs(arm.elbowJoint, { cx: ik.joint.x, cy: ik.joint.y });
				};

				applyArm(leftArm, leftShoulder, leftIK);
				applyArm(rightArm, rightShoulder, rightIK);

				leftDb.setAttribute(
					'transform',
					`translate(${leftIK.end.x.toFixed(2)} ${leftIK.end.y.toFixed(2)})`,
				);
				rightDb.setAttribute(
					'transform',
					`translate(${rightIK.end.x.toFixed(2)} ${rightIK.end.y.toFixed(2)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.24 + press * 0.64 + peakBoost, 0.24, 1);
				const fillOp = (0.2 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.05).toFixed(2);
				leftDelt.setAttribute('fill-opacity', fillOp);
				rightDelt.setAttribute('fill-opacity', fillOp);
				leftDelt.setAttribute('stroke-width', strokeW);
				rightDelt.setAttribute('stroke-width', strokeW);
				deltFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(310 ${(handY + 12).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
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
