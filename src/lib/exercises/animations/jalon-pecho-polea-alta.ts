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

// Geometría biomecánica (vista frontal sentado en máquina de jalón al pecho)
const CENTER_X = 214;
const PULLEY_TOP: Vec2 = { x: CENTER_X, y: 34 };
const PULLEY_BACK: Vec2 = { x: 82, y: 34 };

const BAR_Y_TOP = 64;
const BAR_Y_BOTTOM = 114;
const GRIP_HALF_W = 54;

const SHOULDER_HALF_W = 22;
const SHOULDER_Y_TOP = 107;
const SHOULDER_Y_BOTTOM = 113;

const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.42,
		cue: 'Deprime las escápulas y jala la barra hacia la parte superior del pecho llevando los codos hacia las costillas.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Sostén la barra cerca de las clavículas apretando los dorsales sin encorvar los hombros hacia adelante.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Controla el ascenso de la barra resistiendo la carga mientras el torso permanece estable.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'EXTENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Permite un estiramiento completo del dorsal arriba sin perder la tensión escapular.',
		emphasis: 'neutral',
	},
];

/** 0 = brazos extendidos arriba, 1 = barra en pecho superior */
function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const jalonPechoPoleaAltaAnimation: ExerciseAnimation = {
	id: 'jalon-pecho-polea-alta',
	durationMs: 3300,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de jalón al pecho en polea alta en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de máquina de polea alta ----------
		const machine = svgEl('g', { id: 'lat-pulldown-machine' });
		machine.append(
			// Columna de torre izquierda
			svgEl('rect', {
				x: 76,
				y: 26,
				width: 12,
				height: FLOOR_Y - 26,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Base torre
			svgEl('rect', {
				x: 60,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Viga superior horizontal
			svgEl('rect', {
				x: 76,
				y: 22,
				width: CENTER_X - 76 + 18,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Soporte de asiento y base inferior
			svgEl('rect', {
				x: CENTER_X - 4,
				y: 170,
				width: 8,
				height: FLOOR_Y - 170,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X - 24,
				y: FLOOR_Y - 6,
				width: 48,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: CENTER_X - 28,
				y: 164,
				width: 56,
				height: 8,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1,
			}),
			// Poleas superiores
			svgEl('circle', {
				cx: PULLEY_BACK.x,
				cy: PULLEY_BACK.y,
				r: 6.5,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.35)',
				'stroke-width': 1.2,
			}),
			svgEl('circle', { cx: PULLEY_BACK.x, cy: PULLEY_BACK.y, r: 2, fill: '#e5e2e1' }),
			svgEl('circle', {
				cx: PULLEY_TOP.x,
				cy: PULLEY_TOP.y,
				r: 7,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.3,
			}),
			svgEl('circle', { cx: PULLEY_TOP.x, cy: PULLEY_TOP.y, r: 2.2, fill: '#e5e2e1' }),
		);

		// Torre de placas (se eleva al traccionar)
		const weightStack = svgEl('g', { id: 'lat-pulldown-weights' });
		for (let i = 0; i < 6; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 68,
					y: 158 + i * 7.5,
					width: 28,
					height: 5.5,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		machine.append(weightStack);
		svg.append(machine);

		// ---------- 2. Cables y guía de trayectoria ----------
		const cableBack = svgEl('line', {
			x1: PULLEY_BACK.x,
			y1: PULLEY_BACK.y,
			x2: PULLEY_BACK.x,
			y2: 158,
			stroke: 'rgba(229,226,225,0.5)',
			'stroke-width': 1.2,
		});
		const cableTop = svgEl('line', {
			x1: PULLEY_BACK.x,
			y1: PULLEY_BACK.y - 6,
			x2: PULLEY_TOP.x,
			y2: PULLEY_TOP.y - 6,
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.2,
		});
		const cableDown = svgEl('line', {
			x1: PULLEY_TOP.x,
			y1: PULLEY_TOP.y + 7,
			x2: PULLEY_TOP.x,
			y2: BAR_Y_TOP,
			stroke: 'rgba(229,226,225,0.75)',
			'stroke-width': 1.4,
		});

		svg.append(
			cableBack,
			cableTop,
			cableDown,
			svgEl('line', {
				x1: CENTER_X,
				y1: BAR_Y_TOP,
				x2: CENTER_X,
				y2: BAR_Y_BOTTOM,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
		);

		// ---------- 3. Silueta del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-lat-pulldown' });

		// Piernas sentadas + pies en el suelo
		athlete.append(
			svgEl('path', {
				d: `M ${CENTER_X - 13} 162 L ${CENTER_X - 18} 190 L ${CENTER_X - 18} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 162 L ${CENTER_X + 18} 190 L ${CENTER_X + 18} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 13} 162 L ${CENTER_X - 18} 190 L ${CENTER_X - 18} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 162 L ${CENTER_X + 18} 190 L ${CENTER_X + 18} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			// Pies
			svgEl('rect', {
				x: CENTER_X - 25,
				y: 214,
				width: 14,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.32)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 11,
				y: 214,
				width: 14,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.32)',
				'stroke-width': 1,
			}),
			// Rodillos de sujeción sobre muslos
			svgEl('rect', {
				x: CENTER_X - 31,
				y: 151,
				width: 24,
				height: 9,
				rx: 4,
				fill: '#333333',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 7,
				y: 151,
				width: 24,
				height: 9,
				rx: 4,
				fill: '#333333',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1,
			}),
		);

		// Torso en V + cuello + cabeza
		athlete.append(
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 108`,
					`C ${CENTER_X - 14} 102, ${CENTER_X + 14} 102, ${CENTER_X + 24} 108`,
					`C ${CENTER_X + 24} 125, ${CENTER_X + 17} 145, ${CENTER_X + 14} 163`,
					`L ${CENTER_X - 14} 163`,
					`C ${CENTER_X - 17} 145, ${CENTER_X - 24} 125, ${CENTER_X - 24} 108 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: CENTER_X,
				y1: 94,
				x2: CENTER_X,
				y2: 105,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: 83,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Resaltado muscular bilateral: DORSAL ANCHO
		const latsGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const leftLat = svgEl('path', {
			d: `M ${CENTER_X - 22} 116 C ${CENTER_X - 24} 131, ${CENTER_X - 18} 146, ${CENTER_X - 11} 154 C ${CENTER_X - 10} 142, ${CENTER_X - 12} 126, ${CENTER_X - 22} 116 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rightLat = svgEl('path', {
			d: `M ${CENTER_X + 22} 116 C ${CENTER_X + 24} 131, ${CENTER_X + 18} 146, ${CENTER_X + 11} 154 C ${CENTER_X + 10} 142, ${CENTER_X + 12} 126, ${CENTER_X + 22} 116 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const latFibers = svgEl('path', {
			d: [
				`M ${CENTER_X - 21} 121 Q ${CENTER_X - 16} 132 ${CENTER_X - 12} 143`,
				`M ${CENTER_X - 19} 130 Q ${CENTER_X - 15} 140 ${CENTER_X - 12} 150`,
				`M ${CENTER_X + 21} 121 Q ${CENTER_X + 16} 132 ${CENTER_X + 12} 143`,
				`M ${CENTER_X + 19} 130 Q ${CENTER_X + 15} 140 ${CENTER_X + 12} 150`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		latsGroup.append(leftLat, rightLat, latFibers);
		athlete.append(latsGroup);

		// ---------- 4. Brazos articulados (2-bone IK simétrico) ----------
		const armsGroup = svgEl('g', { id: 'lat-pulldown-arms' });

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

		// ---------- 5. Barra ancha de jalón ----------
		const latBar = svgEl('g', { id: 'lat-pulldown-bar' });
		latBar.append(
			// Mosquetón central
			svgEl('circle', {
				cx: 0,
				cy: -3,
				r: 3,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 1.1,
			}),
			// Barra con extremos angulados
			svgEl('path', {
				d: `M ${-GRIP_HALF_W - 14} 5 L ${-GRIP_HALF_W + 8} 0 L ${GRIP_HALF_W - 8} 0 L ${GRIP_HALF_W + 14} 5`,
				fill: 'none',
				stroke: '#3f3f3f',
				'stroke-width': 5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${-GRIP_HALF_W - 14} 3.8 L ${-GRIP_HALF_W + 8} -1.2 L ${GRIP_HALF_W - 8} -1.2 L ${GRIP_HALF_W + 14} 3.8`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			// Agarres / puños
			svgEl('rect', {
				x: -GRIP_HALF_W - 6,
				y: -2,
				width: 12,
				height: 8.5,
				rx: 3,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('rect', {
				x: GRIP_HALF_W - 6,
				y: -2,
				width: 12,
				height: 8.5,
				rx: 3,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
		);

		svg.append(athlete, armsGroup, latBar);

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
			d: 'M -5 5 L 0 13 L 5 5',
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
		viewTag.textContent = 'VISTA FRONTAL · POLEA ALTA · DORSAL ANCHO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const barY = lerp(BAR_Y_TOP, BAR_Y_BOTTOM, pull);
				const shoulderY = lerp(SHOULDER_Y_TOP, SHOULDER_Y_BOTTOM, pull);

				latBar.setAttribute('transform', `translate(${CENTER_X} ${barY.toFixed(2)})`);
				setAttrs(cableDown, { y2: barY - 4 });

				const stackLift = -lerp(0, 42, pull);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);
				setAttrs(cableBack, { y2: 158 + stackLift });

				const leftShoulder: Vec2 = { x: CENTER_X - SHOULDER_HALF_W, y: shoulderY };
				const rightShoulder: Vec2 = { x: CENTER_X + SHOULDER_HALF_W, y: shoulderY };
				const leftHand: Vec2 = { x: CENTER_X - GRIP_HALF_W, y: barY + 2 };
				const rightHand: Vec2 = { x: CENTER_X + GRIP_HALF_W, y: barY + 2 };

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
					setAttrs(arm.elbowJoint, { cx: ik.joint.x, cy: ik.joint.y });
					setAttrs(arm.shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				};

				applyArm(leftArm, leftShoulder, leftIK);
				applyArm(rightArm, rightShoulder, rightIK);

				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + pull * 0.68 + peakBoost, 0.22, 1);
				const fillOp = (0.2 + activation * 0.66).toFixed(2);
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
						`translate(314 ${(barY + 8).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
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
