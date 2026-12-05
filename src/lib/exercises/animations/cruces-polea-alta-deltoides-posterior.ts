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

// Geometría biomecánica (vista posterior simétrica entre dos torres de polea alta con cables cruzados)
const CX = 188;
const SHOULDER_L: Vec2 = { x: CX - 24, y: 86 };
const SHOULDER_R: Vec2 = { x: CX + 24, y: 86 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Poleas altas gemelas (izq y der)
const PULLEY_L: Vec2 = { x: 64, y: 46 };
const PULLEY_R: Vec2 = { x: 312, y: 46 };
const STACK_BASE_Y = 148;
const STACK_TRAVEL = 32;

// Posiciones de manos: inicio cruzadas al frente/arriba, fin abiertas a la altura de los hombros
const HAND_L_START: Vec2 = { x: CX + 14, y: 74 };
const HAND_L_END: Vec2 = { x: CX - 86, y: 98 };
const HAND_R_START: Vec2 = { x: CX - 14, y: 74 };
const HAND_R_END: Vec2 = { x: CX + 86, y: 98 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.42,
		cue: 'Tira de los cables cruzados hacia afuera y atrás a la altura de los hombros con codos casi extendidos.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa breve con los brazos abiertos apretando el deltoides posterior sin arquear la espalda baja.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Retorna suavemente cruzando las manos frente al rostro manteniendo tensión constante en los cables.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Permite el cruce frontal controlado para estirar las fibras posteriores antes de la siguiente tracción.',
		emphasis: 'neutral',
	},
];

function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const crucesPoleaAltaDeltoidesPosteriorAnimation: ExerciseAnimation = {
	id: 'cruces-polea-alta-deltoides-posterior',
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
			'Animación biomecánica de cruces en polea alta para deltoides posterior en vista trasera',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torres gemelas de polea alta ----------
		function createTower(x: number, pulley: Vec2) {
			const group = svgEl('g');
			group.append(
				svgEl('rect', {
					x,
					y: 34,
					width: 30,
					height: FLOOR_Y - 34,
					rx: 2,
					fill: '#161616',
					stroke: 'rgba(255,255,255,0.18)',
					'stroke-width': 1.1,
				}),
				svgEl('circle', {
					cx: pulley.x,
					cy: pulley.y,
					r: 5.5,
					fill: '#1b1b1b',
					stroke: accentColor,
					'stroke-width': 1.25,
				}),
				svgEl('circle', {
					cx: pulley.x,
					cy: pulley.y,
					r: 2,
					fill: '#e5e2e1',
				}),
			);
			const stack = svgEl('g');
			for (let i = 0; i < 5; i++) {
				stack.append(
					svgEl('rect', {
						x: x + 4,
						y: i * 8,
						width: 22,
						height: 6,
						rx: 1,
						fill: i < 3 ? '#2c2c2c' : '#202020',
						stroke: i === 2 ? accentColor : 'rgba(255,255,255,0.2)',
						'stroke-width': i === 2 ? 1 : 0.75,
					}),
				);
			}
			group.append(stack);
			svg.append(group);
			return stack;
		}

		const stackL = createTower(36, PULLEY_L);
		const stackR = createTower(310, PULLEY_R);

		// ---------- 2. Guías de trayectoria horizontal ----------
		svg.append(
			svgEl('line', {
				x1: HAND_L_START.x,
				y1: HAND_L_START.y,
				x2: HAND_L_END.x,
				y2: HAND_L_END.y,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('line', {
				x1: HAND_R_START.x,
				y1: HAND_R_START.y,
				x2: HAND_R_END.x,
				y2: HAND_R_END.y,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HAND_L_END.x, cy: HAND_L_END.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
			svgEl('circle', { cx: HAND_R_END.x, cy: HAND_R_END.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Cables cruzados (polea izq -> mano der, polea der -> mano izq) ----------
		const cableLtoR = svgEl('line', {
			x1: PULLEY_L.x,
			y1: PULLEY_L.y,
			x2: HAND_R_START.x,
			y2: HAND_R_START.y,
			stroke: accentColor,
			'stroke-opacity': 0.85,
			'stroke-width': 1.5,
		});
		const cableRtoL = svgEl('line', {
			x1: PULLEY_R.x,
			y1: PULLEY_R.y,
			x2: HAND_L_START.x,
			y2: HAND_L_START.y,
			stroke: accentColor,
			'stroke-opacity': 0.85,
			'stroke-width': 1.5,
		});
		svg.append(cableLtoR, cableRtoL);

		// ---------- 4. Silueta trasera del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-cable-rear-delt' });
		athlete.append(
			// Piernas firmes
			svgEl('path', {
				d: `M ${CX - 11} 144 L ${CX - 14} 180 L ${CX - 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CX + 11} 144 L ${CX + 14} 180 L ${CX + 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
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
			// Espalda (vista posterior)
			svgEl('path', {
				d: [
					`M ${CX - 27} 82`,
					`C ${CX - 16} 74, ${CX + 16} 74, ${CX + 27} 82`,
					`L ${CX + 19} 144`,
					`C ${CX + 12} 149, ${CX - 12} 149, ${CX - 19} 144 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea espinal sutil (confirma vista posterior)
			svgEl('line', {
				x1: CX,
				y1: 79,
				x2: CX,
				y2: 142,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza
			svgEl('rect', {
				x: CX - 5,
				y: 65,
				width: 10,
				height: 13,
				rx: 3,
				fill: '#282828',
			}),
			svgEl('circle', {
				cx: CX,
				cy: 54,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular bilateral: Deltoides posterior ----------
		const rearGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const rearL = svgEl('path', {
			d: `M ${SHOULDER_L.x + 7} 79 C ${SHOULDER_L.x - 6} 77, ${SHOULDER_L.x - 12} 86, ${SHOULDER_L.x - 6} 96 C ${SHOULDER_L.x + 1} 96, ${SHOULDER_L.x + 6} 90, ${SHOULDER_L.x + 7} 79 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const rearR = svgEl('path', {
			d: `M ${SHOULDER_R.x - 7} 79 C ${SHOULDER_R.x + 6} 77, ${SHOULDER_R.x + 12} 86, ${SHOULDER_R.x + 6} 96 C ${SHOULDER_R.x - 1} 96, ${SHOULDER_R.x - 6} 90, ${SHOULDER_R.x - 7} 79 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const rearFibers = svgEl('path', {
			d: `M ${SHOULDER_L.x + 3} 82 Q ${SHOULDER_L.x - 4} 86 ${SHOULDER_L.x - 5} 93 M ${SHOULDER_R.x - 3} 82 Q ${SHOULDER_R.x + 4} 86 ${SHOULDER_R.x + 5} 93`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		rearGroup.append(rearL, rearR, rearFibers);
		athlete.append(rearGroup);

		// ---------- 6. Brazos articulados bilaterales ----------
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
				r: 2.9,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.25,
			});
			const grip = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 4.2,
				fill: '#1a1a1a',
				stroke: '#abd600',
				'stroke-width': 1.5,
			});
			athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, grip);
			return { upper, upperBone, fore, foreBone, elbowJoint, grip };
		}

		const armL = createArm(SHOULDER_L);
		const armR = createArm(SHOULDER_R);
		svg.append(athlete);

		// ---------- 7. Vectores de fuerza laterales ----------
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
		viewTag.textContent = 'VISTA POSTERIOR · CRUCE EN POLEA ALTA · DELTOIDES POSTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);

				const targetL: Vec2 = {
					x: lerp(HAND_L_START.x, HAND_L_END.x, pull),
					y: lerp(HAND_L_START.y, HAND_L_END.y, pull),
				};
				const targetR: Vec2 = {
					x: lerp(HAND_R_START.x, HAND_R_END.x, pull),
					y: lerp(HAND_R_START.y, HAND_R_END.y, pull),
				};

				const solL = solve2BoneIK(SHOULDER_L, targetL, UPPER_ARM_LEN, FOREARM_LEN, -1);
				const solR = solve2BoneIK(SHOULDER_R, targetR, UPPER_ARM_LEN, FOREARM_LEN, 1);

				setAttrs(armL.upper, { x2: solL.joint.x, y2: solL.joint.y });
				setAttrs(armL.upperBone, { x2: solL.joint.x, y2: solL.joint.y });
				setAttrs(armL.fore, { x1: solL.joint.x, y1: solL.joint.y, x2: solL.end.x, y2: solL.end.y });
				setAttrs(armL.foreBone, { x1: solL.joint.x, y1: solL.joint.y, x2: solL.end.x, y2: solL.end.y });
				setAttrs(armL.elbowJoint, { cx: solL.joint.x, cy: solL.joint.y });
				setAttrs(armL.grip, { cx: solL.end.x, cy: solL.end.y });

				setAttrs(armR.upper, { x2: solR.joint.x, y2: solR.joint.y });
				setAttrs(armR.upperBone, { x2: solR.joint.x, y2: solR.joint.y });
				setAttrs(armR.fore, { x1: solR.joint.x, y1: solR.joint.y, x2: solR.end.x, y2: solR.end.y });
				setAttrs(armR.foreBone, { x1: solR.joint.x, y1: solR.joint.y, x2: solR.end.x, y2: solR.end.y });
				setAttrs(armR.elbowJoint, { cx: solR.joint.x, cy: solR.joint.y });
				setAttrs(armR.grip, { cx: solR.end.x, cy: solR.end.y });

				// Cables cruzados siempre tensos desde cada polea alta a la mano opuesta
				setAttrs(cableLtoR, { x2: solR.end.x, y2: solR.end.y });
				setAttrs(cableRtoL, { x2: solL.end.x, y2: solL.end.y });

				// Movimiento de ambos bloques de placas
				const stackY = STACK_BASE_Y - pull * STACK_TRAVEL;
				stackL.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);
				stackR.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);

				// Activación muscular (tensión constante de poleas)
				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.28 + pull * 0.62 + peakBoost, 0.28, 1);
				const fillOp = (0.2 + activation * 0.64).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				rearL.setAttribute('fill-opacity', fillOp);
				rearR.setAttribute('fill-opacity', fillOp);
				rearL.setAttribute('stroke-width', strokeW);
				rearR.setAttribute('stroke-width', strokeW);
				rearFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const angL = isConc ? 166 : -14;
					const angR = isConc ? 14 : 194;
					arrowL.setAttribute(
						'transform',
						`translate(${(solL.end.x - 16).toFixed(1)} ${(solL.end.y + 18).toFixed(1)}) rotate(${angL})`,
					);
					arrowR.setAttribute(
						'transform',
						`translate(${(solR.end.x + 16).toFixed(1)} ${(solR.end.y + 18).toFixed(1)}) rotate(${angR})`,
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
