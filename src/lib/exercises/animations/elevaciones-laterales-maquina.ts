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

// Geometría biomecánica (vista frontal sentado en máquina de elevaciones laterales)
const CX = 202;
const SHOULDER_L: Vec2 = { x: CX - 24, y: 88 };
const SHOULDER_R: Vec2 = { x: CX + 24, y: 88 };
const PIVOT_L: Vec2 = { x: CX - 30, y: 84 };
const PIVOT_R: Vec2 = { x: CX + 30, y: 84 };
const LEVER_LEN = 54;
const UPPER_ARM_LEN = 42;
const FOREARM_LEN = 26;

const STACK_BASE_Y = 144;
const STACK_TRAVEL = 36;

// Ángulo de abducción bilateral (0° abajo, 88° horizontal)
const START_ABD_DEG = 10;
const END_ABD_DEG = 88;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ABDUCCIÓN',
		start: 0,
		end: 0.42,
		cue: 'Empuja las almohadillas hacia afuera con la cara externa de los codos manteniendo el pecho apoyado.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa breve a 90° con los hombros deprimidos para aislar completamente el deltoides lateral.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Controla el retorno de las palancas sin dejar que las placas golpeen en la base.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'TENSIÓN BASE',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén los codos alineados con los pivotes de la máquina antes de iniciar la siguiente repetición.',
		emphasis: 'neutral',
	},
];

function computeRaise(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

function leverEnd(pivot: Vec2, side: -1 | 1, abdDeg: number, len: number): Vec2 {
	const rad = (abdDeg * Math.PI) / 180;
	return {
		x: pivot.x + side * Math.sin(rad) * len,
		y: pivot.y + Math.cos(rad) * len,
	};
}

export const elevacionesLateralesMaquinaAnimation: ExerciseAnimation = {
	id: 'elevaciones-laterales-maquina',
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
			'Animación biomecánica de elevaciones laterales en máquina en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina y columna de placas ----------
		const machine = svgEl('g', { id: 'lateral-machine' });
		machine.append(
			// Columna de pesas a la izquierda
			svgEl('rect', {
				x: 48,
				y: 44,
				width: 44,
				height: FLOOR_Y - 44,
				rx: 2,
				fill: '#161616',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.1,
			}),
			// Puente superior hacia los pivotes
			svgEl('path', {
				d: `M 92 64 L ${CX + 38} 64 L ${CX + 38} 84`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 6,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Bastidor central del asiento y respaldo
			svgEl('rect', {
				x: CX - 22,
				y: 78,
				width: 44,
				height: 76,
				rx: 5,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.1,
			}),
			svgEl('rect', {
				x: CX - 28,
				y: 152,
				width: 56,
				height: 11,
				rx: 3,
				fill: '#202020',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1.1,
			}),
			// Pedestal del asiento
			svgEl('rect', {
				x: CX - 6,
				y: 163,
				width: 12,
				height: FLOOR_Y - 163,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
		);

		// Bloque de pesas móvil
		const weightStack = svgEl('g', { id: 'machine-stack' });
		for (let i = 0; i < 6; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 54,
					y: i * 8,
					width: 32,
					height: 6.5,
					rx: 1,
					fill: i < 3 ? '#2c2c2c' : '#202020',
					stroke: i === 2 ? accentColor : 'rgba(255,255,255,0.2)',
					'stroke-width': i === 2 ? 1.1 : 0.8,
				}),
			);
		}
		machine.append(weightStack);
		svg.append(machine);

		// ---------- 2. Guías de arco de las palancas ----------
		const startL = leverEnd(PIVOT_L, -1, START_ABD_DEG, LEVER_LEN);
		const endL = leverEnd(PIVOT_L, -1, END_ABD_DEG, LEVER_LEN);
		const startR = leverEnd(PIVOT_R, 1, START_ABD_DEG, LEVER_LEN);
		const endR = leverEnd(PIVOT_R, 1, END_ABD_DEG, LEVER_LEN);

		svg.append(
			svgEl('path', {
				d: `M ${startL.x.toFixed(1)} ${startL.y.toFixed(1)} A ${LEVER_LEN} ${LEVER_LEN} 0 0 1 ${endL.x.toFixed(1)} ${endL.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${startR.x.toFixed(1)} ${startR.y.toFixed(1)} A ${LEVER_LEN} ${LEVER_LEN} 0 0 0 ${endR.x.toFixed(1)} ${endR.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: endL.x, cy: endL.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
			svgEl('circle', { cx: endR.x, cy: endR.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Palancas mecánicas y almohadillas ----------
		function createLever(pivot: Vec2) {
			const bar = svgEl('line', {
				x1: pivot.x,
				y1: pivot.y,
				x2: pivot.x,
				y2: pivot.y,
				stroke: '#353534',
				'stroke-width': 5.5,
				'stroke-linecap': 'round',
			});
			const barHi = svgEl('line', {
				x1: pivot.x,
				y1: pivot.y,
				x2: pivot.x,
				y2: pivot.y,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			});
			const pad = svgEl('rect', {
				x: -7,
				y: -11,
				width: 14,
				height: 22,
				rx: 4,
				fill: '#1a1a1a',
				stroke: accentColor,
				'stroke-width': 1.35,
			});
			const cam = svgEl('circle', {
				cx: pivot.x,
				cy: pivot.y,
				r: 5,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			});
			svg.append(bar, barHi, pad, cam);
			return { bar, barHi, pad };
		}

		const leverL = createLever(PIVOT_L);
		const leverR = createLever(PIVOT_R);

		// ---------- 4. Silueta frontal del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-seated-lateral' });
		athlete.append(
			// Piernas sentadas
			svgEl('path', {
				d: `M ${CX - 14} 156 L ${CX - 20} 184 L ${CX - 20} 214`,
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CX + 14} 156 L ${CX + 20} 184 L ${CX + 20} 214`,
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('rect', {
				x: CX - 28,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX + 12,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			// Torso
			svgEl('path', {
				d: [
					`M ${CX - 25} 84`,
					`C ${CX - 15} 77, ${CX + 15} 77, ${CX + 25} 84`,
					`L ${CX + 19} 150`,
					`C ${CX + 12} 155, ${CX - 12} 155, ${CX - 19} 150 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('rect', {
				x: CX - 5,
				y: 67,
				width: 10,
				height: 13,
				rx: 3,
				fill: '#282828',
			}),
			svgEl('circle', {
				cx: CX,
				cy: 56,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular bilateral: Deltoides lateral ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltL = svgEl('path', {
			d: `M ${SHOULDER_L.x + 3} 80 C ${SHOULDER_L.x - 8} 80, ${SHOULDER_L.x - 13} 89, ${SHOULDER_L.x - 8} 100 C ${SHOULDER_L.x - 2} 99, ${SHOULDER_L.x + 2} 93, ${SHOULDER_L.x + 3} 80 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltR = svgEl('path', {
			d: `M ${SHOULDER_R.x - 3} 80 C ${SHOULDER_R.x + 8} 80, ${SHOULDER_R.x + 13} 89, ${SHOULDER_R.x + 8} 100 C ${SHOULDER_R.x + 2} 99, ${SHOULDER_R.x - 2} 93, ${SHOULDER_R.x - 3} 80 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: `M ${SHOULDER_L.x - 2} 84 Q ${SHOULDER_L.x - 7} 90 ${SHOULDER_L.x - 5} 97 M ${SHOULDER_R.x + 2} 84 Q ${SHOULDER_R.x + 7} 90 ${SHOULDER_R.x + 5} 97`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		deltGroup.append(deltL, deltR, deltFibers);
		athlete.append(deltGroup);

		// ---------- 6. Brazos flexionados contra las almohadillas ----------
		function createArm(shoulder: Vec2) {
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
				r: 3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.25,
			});
			athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint);
			return { upper, upperBone, fore, foreBone, elbowJoint };
		}

		const armL = createArm(SHOULDER_L);
		const armR = createArm(SHOULDER_R);
		svg.append(athlete);

		// ---------- 7. Vectores tangenciales de fuerza ----------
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

		// ---------- 8. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL · MÁQUINA LATERAL · DELTOIDES LATERAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const abdDeg = lerp(START_ABD_DEG, END_ABD_DEG, raise);

				const padL = leverEnd(PIVOT_L, -1, abdDeg, LEVER_LEN);
				const padR = leverEnd(PIVOT_R, 1, abdDeg, LEVER_LEN);

				setAttrs(leverL.bar, { x2: padL.x, y2: padL.y });
				setAttrs(leverL.barHi, { x2: padL.x, y2: padL.y });
				leverL.pad.setAttribute(
					'transform',
					`translate(${padL.x.toFixed(1)} ${padL.y.toFixed(1)}) rotate(${abdDeg.toFixed(1)})`,
				);

				setAttrs(leverR.bar, { x2: padR.x, y2: padR.y });
				setAttrs(leverR.barHi, { x2: padR.x, y2: padR.y });
				leverR.pad.setAttribute(
					'transform',
					`translate(${padR.x.toFixed(1)} ${padR.y.toFixed(1)}) rotate(${(-abdDeg).toFixed(1)})`,
				);

				// Posiciones de brazos (codos empujando las almohadillas, antebrazos hacia adelante en perspectiva)
				const elbowL = leverEnd(SHOULDER_L, -1, abdDeg, UPPER_ARM_LEN);
				const handL: Vec2 = { x: elbowL.x - 5, y: elbowL.y - FOREARM_LEN * 0.35 + 10 };
				const elbowR = leverEnd(SHOULDER_R, 1, abdDeg, UPPER_ARM_LEN);
				const handR: Vec2 = { x: elbowR.x + 5, y: elbowR.y - FOREARM_LEN * 0.35 + 10 };

				setAttrs(armL.upper, { x2: elbowL.x, y2: elbowL.y });
				setAttrs(armL.upperBone, { x2: elbowL.x, y2: elbowL.y });
				setAttrs(armL.fore, { x1: elbowL.x, y1: elbowL.y, x2: handL.x, y2: handL.y });
				setAttrs(armL.foreBone, { x1: elbowL.x, y1: elbowL.y, x2: handL.x, y2: handL.y });
				setAttrs(armL.elbowJoint, { cx: elbowL.x, cy: elbowL.y });

				setAttrs(armR.upper, { x2: elbowR.x, y2: elbowR.y });
				setAttrs(armR.upperBone, { x2: elbowR.x, y2: elbowR.y });
				setAttrs(armR.fore, { x1: elbowR.x, y1: elbowR.y, x2: handR.x, y2: handR.y });
				setAttrs(armR.foreBone, { x1: elbowR.x, y1: elbowR.y, x2: handR.x, y2: handR.y });
				setAttrs(armR.elbowJoint, { cx: elbowR.x, cy: elbowR.y });

				// Desplazamiento de la columna de pesas
				const stackY = STACK_BASE_Y - raise * STACK_TRAVEL;
				weightStack.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);

				// Activación muscular (tensión guiada y uniforme de la leva)
				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + raise * 0.64 + peakBoost, 0.24, 1);
				const fillOp = (0.2 + activation * 0.64).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				deltL.setAttribute('fill-opacity', fillOp);
				deltR.setAttribute('fill-opacity', fillOp);
				deltL.setAttribute('stroke-width', strokeW);
				deltR.setAttribute('stroke-width', strokeW);
				deltFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));

				// Vectores tangenciales
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const posL = leverEnd(PIVOT_L, -1, abdDeg, LEVER_LEN + 16);
					const posR = leverEnd(PIVOT_R, 1, abdDeg, LEVER_LEN + 16);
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
