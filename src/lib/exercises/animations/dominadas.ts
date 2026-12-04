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

// Geometría biomecánica (vista posterior simétrica en barra fija)
const CENTER_X = 190;
const BAR_Y = 44;
const LEFT_HAND: Vec2 = { x: CENTER_X - 46, y: BAR_Y };
const RIGHT_HAND: Vec2 = { x: CENTER_X + 46, y: BAR_Y };

const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Desplazamiento vertical del cuerpo (hombros desde y=110 en extensión -> y=58 en la cima)
const SHOULDER_Y_BOTTOM = 110;
const SHOULDER_Y_TOP = 58;
const SHOULDER_HALF_W = 22;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.42,
		cue: 'Deprime las escápulas y lleva los codos hacia abajo y hacia las costillas acercando el pecho a la barra.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CIMA',
		start: 0.42,
		end: 0.56,
		cue: 'Sostén brevemente con la barbilla sobre la barra y los dorsales completamente contraídos.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende de forma controlada resistiendo la gravedad sin balancear las piernas.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'EXTENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Estira por completo los dorsales manteniendo hombros activos (sin colgar pasivamente).',
		emphasis: 'neutral',
	},
];

/** 0 = colgado abajo, 1 = pecho/barbilla en la barra */
function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const dominadasAnimation: ExerciseAnimation = {
	id: 'dominadas',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de dominadas en barra fija en vista posterior',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura / Jaula de dominadas ----------
		const rack = svgEl('g', { id: 'pullup-rack' });
		rack.append(
			// Postes laterales
			svgEl('rect', {
				x: 92,
				y: 34,
				width: 10,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 278,
				y: 34,
				width: 10,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Bases
			svgEl('rect', {
				x: 80,
				y: FLOOR_Y - 6,
				width: 34,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 266,
				y: FLOOR_Y - 6,
				width: 34,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Barra horizontal de dominadas
			svgEl('line', {
				x1: 92,
				y1: BAR_Y,
				x2: 288,
				y2: BAR_Y,
				stroke: '#3a3a3a',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 92,
				y1: BAR_Y - 1.2,
				x2: 288,
				y2: BAR_Y - 1.2,
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.1,
			}),
		);
		svg.append(rack);

		// Guía vertical de recorrido
		svg.append(
			svgEl('line', {
				x1: CENTER_X,
				y1: SHOULDER_Y_TOP,
				x2: CENTER_X,
				y2: SHOULDER_Y_BOTTOM,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
		);

		// ---------- 2. Brazos articulados (2-bone IK simétrico) ----------
		const armsGroup = svgEl('g', { id: 'pullup-arms' });

		function createArmElements() {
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
			const elbowJoint = svgEl('circle', {
				r: 3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.3,
			});
			const shoulderJoint = svgEl('circle', {
				r: 3,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.2,
			});
			armsGroup.append(upper, upperBone, fore, foreBone, elbowJoint, shoulderJoint);
			return { upper, upperBone, fore, foreBone, elbowJoint, shoulderJoint };
		}

		const leftArm = createArmElements();
		const rightArm = createArmElements();

		// Puños fijos sobre la barra
		const grips = svgEl('g', { id: 'pullup-grips' });
		for (const pt of [LEFT_HAND, RIGHT_HAND]) {
			grips.append(
				svgEl('rect', {
					x: pt.x - 6,
					y: pt.y - 4.5,
					width: 12,
					height: 9,
					rx: 3,
					fill: '#232323',
					stroke: '#abd600',
					'stroke-width': 1.3,
				}),
			);
		}

		// ---------- 3. Cuerpo del atleta (se traslada verticalmente en bloque) ----------
		const bodyGroup = svgEl('g', { id: 'pullup-body' });

		// Piernas ligeramente flexionadas en las rodillas y cruzadas atrás
		bodyGroup.append(
			svgEl('path', {
				d: `M ${CENTER_X - 9} 56 L ${CENTER_X - 11} 92 L ${CENTER_X - 5} 118`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 9} 56 L ${CENTER_X + 11} 92 L ${CENTER_X + 5} 118`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 9} 56 L ${CENTER_X - 11} 92 L ${CENTER_X - 5} 118`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.24)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 9} 56 L ${CENTER_X + 11} 92 L ${CENTER_X + 5} 118`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.24)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Torso vista posterior (forma en V)
		bodyGroup.append(
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 0`,
					`C ${CENTER_X - 14} -6, ${CENTER_X + 14} -6, ${CENTER_X + 24} 0`,
					`C ${CENTER_X + 25} 18, ${CENTER_X + 18} 40, ${CENTER_X + 14} 58`,
					`L ${CENTER_X - 14} 58`,
					`C ${CENTER_X - 18} 40, ${CENTER_X - 25} 18, ${CENTER_X - 24} 0 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Columna central sutil
			svgEl('line', {
				x1: CENTER_X,
				y1: -2,
				x2: CENTER_X,
				y2: 52,
				stroke: 'rgba(229,226,225,0.18)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: CENTER_X,
				y1: -12,
				x2: CENTER_X,
				y2: -3,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: -24,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Resaltado muscular bilateral: DORSAL ANCHO (alas en V)
		const latsGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const leftLat = svgEl('path', {
			d: `M ${CENTER_X - 22} 8 C ${CENTER_X - 23} 24, ${CENTER_X - 16} 40, ${CENTER_X - 5} 48 C ${CENTER_X - 4} 34, ${CENTER_X - 6} 18, ${CENTER_X - 22} 8 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rightLat = svgEl('path', {
			d: `M ${CENTER_X + 22} 8 C ${CENTER_X + 23} 24, ${CENTER_X + 16} 40, ${CENTER_X + 5} 48 C ${CENTER_X + 4} 34, ${CENTER_X + 6} 18, ${CENTER_X + 22} 8 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const latFibers = svgEl('path', {
			d: [
				`M ${CENTER_X - 20} 14 Q ${CENTER_X - 14} 24 ${CENTER_X - 7} 36`,
				`M ${CENTER_X - 18} 22 Q ${CENTER_X - 13} 32 ${CENTER_X - 7} 43`,
				`M ${CENTER_X + 20} 14 Q ${CENTER_X + 14} 24 ${CENTER_X + 7} 36`,
				`M ${CENTER_X + 18} 22 Q ${CENTER_X + 13} 32 ${CENTER_X + 7} 43`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		latsGroup.append(leftLat, rightLat, latFibers);
		bodyGroup.append(latsGroup);

		svg.append(armsGroup, bodyGroup, grips);

		// ---------- 4. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -13,
			x2: 0,
			y2: 13,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -6 L 0 -14 L 5 -6',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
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
		viewTag.textContent = 'VISTA POSTERIOR · BARRA FIJA · DORSAL ANCHO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const shoulderY = lerp(SHOULDER_Y_BOTTOM, SHOULDER_Y_TOP, pull);

				bodyGroup.setAttribute('transform', `translate(0 ${shoulderY.toFixed(2)})`);

				const leftShoulder: Vec2 = { x: CENTER_X - SHOULDER_HALF_W, y: shoulderY };
				const rightShoulder: Vec2 = { x: CENTER_X + SHOULDER_HALF_W, y: shoulderY };

				const leftIK = solve2BoneIK(leftShoulder, LEFT_HAND, UPPER_ARM_LEN, FOREARM_LEN, -1);
				const rightIK = solve2BoneIK(rightShoulder, RIGHT_HAND, UPPER_ARM_LEN, FOREARM_LEN, 1);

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
					setAttrs(arm.elbowJoint, { cx: ik.joint.x, cy: ik.joint.y });
					setAttrs(arm.shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				};

				applyArm(leftArm, leftShoulder, leftIK);
				applyArm(rightArm, rightShoulder, rightIK);

				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + pull * 0.66 + peakBoost, 0.24, 1);
				const fillOp = (0.2 + activation * 0.65).toFixed(2);
				const strokeW = (1.1 + activation * 1.0).toFixed(2);
				leftLat.setAttribute('fill-opacity', fillOp);
				rightLat.setAttribute('fill-opacity', fillOp);
				leftLat.setAttribute('stroke-width', strokeW);
				rightLat.setAttribute('stroke-width', strokeW);
				latFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.62).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(314 ${(shoulderY + 20).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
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
