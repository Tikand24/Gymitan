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

// Geometría biomecánica (vista superior / cenital, atleta sentado mirando hacia el soporte pectoral)
const CX = 188;
const PIVOT_L: Vec2 = { x: 164, y: 124 };
const PIVOT_R: Vec2 = { x: 212, y: 124 };
const MACHINE_ARM_R = 80;

const SHOULDER_L: Vec2 = { x: 152, y: 132 };
const SHOULDER_R: Vec2 = { x: 224, y: 132 };
const UPPER_ARM_LEN = 46;
const FOREARM_LEN = 46;

// Ángulos de barrido de las palancas (90° = frente/arriba, 180° = izquierda, 0° = derecha)
const START_DEG_L = 100;
const END_DEG_L = 188;
const START_DEG_R = 80;
const END_DEG_R = -8;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.42,
		cue: 'Barre las palancas hacia atrás en arco horizontal empujando lejos del cuerpo sin encoger los hombros.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa breve alineando los brazos con el tronco para aislar al máximo el deltoides posterior.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Retorna lentamente hacia el frente controlando la carga sin despegar el pecho del soporte.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén una ligera flexión de codos y tensión continua antes de iniciar la siguiente apertura.',
		emphasis: 'neutral',
	},
];

function polarPoint(origin: Vec2, radius: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * radius,
		y: origin.y - Math.sin(rad) * radius,
	};
}

function computeAbduction(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const aperturasInvertidasMaquinaAnimation: ExerciseAnimation = {
	id: 'aperturas-invertidas-maquina',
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
			'Animación biomecánica de aperturas invertidas en máquina o reverse pec deck en vista superior',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina Reverse Pec Deck (vista superior) ----------
		const machine = svgEl('g', { id: 'reverse-pec-deck-machine' });
		machine.append(
			// Columna frontal y bloque de placas
			svgEl('rect', {
				x: CX - 26,
				y: 28,
				width: 52,
				height: 20,
				rx: 2,
				fill: '#1b1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX - 18,
				y: 33,
				width: 36,
				height: 10,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
			// Asiento debajo del atleta
			svgEl('rect', {
				x: CX - 24,
				y: 120,
				width: 48,
				height: 58,
				rx: 6,
				fill: 'rgba(28,27,27,0.55)',
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			// Soporte pectoral delantero (el atleta apoya el pecho mirando hacia arriba)
			svgEl('rect', {
				x: CX - 24,
				y: 100,
				width: 48,
				height: 13,
				rx: 4,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Barra puente de pivotes
			svgEl('rect', {
				x: PIVOT_L.x - 6,
				y: PIVOT_L.y - 5,
				width: PIVOT_R.x - PIVOT_L.x + 12,
				height: 10,
				rx: 3,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
		);
		svg.append(machine);

		// ---------- 2. Guías de arco horizontal inverso ----------
		const pStartL = polarPoint(PIVOT_L, MACHINE_ARM_R, START_DEG_L);
		const pEndL = polarPoint(PIVOT_L, MACHINE_ARM_R, END_DEG_L);
		const pStartR = polarPoint(PIVOT_R, MACHINE_ARM_R, START_DEG_R);
		const pEndR = polarPoint(PIVOT_R, MACHINE_ARM_R, END_DEG_R);

		svg.append(
			svgEl('path', {
				d: `M ${pStartL.x.toFixed(1)} ${pStartL.y.toFixed(1)} A ${MACHINE_ARM_R} ${MACHINE_ARM_R} 0 0 0 ${pEndL.x.toFixed(1)} ${pEndL.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${pStartR.x.toFixed(1)} ${pStartR.y.toFixed(1)} A ${MACHINE_ARM_R} ${MACHINE_ARM_R} 0 0 1 ${pEndR.x.toFixed(1)} ${pEndR.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pEndL.x, cy: pEndL.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
			svgEl('circle', { cx: pEndR.x, cy: pEndR.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Palancas mecánicas oscilantes ----------
		const mechArmL = svgEl('line', {
			x1: PIVOT_L.x,
			y1: PIVOT_L.y,
			x2: pStartL.x,
			y2: pStartL.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const mechArmR = svgEl('line', {
			x1: PIVOT_R.x,
			y1: PIVOT_R.y,
			x2: pStartR.x,
			y2: pStartR.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const mechArmLHi = svgEl('line', {
			x1: PIVOT_L.x,
			y1: PIVOT_L.y,
			x2: pStartL.x,
			y2: pStartL.y,
			stroke: 'rgba(255,255,255,0.2)',
			'stroke-width': 1,
		});
		const mechArmRHi = svgEl('line', {
			x1: PIVOT_R.x,
			y1: PIVOT_R.y,
			x2: pStartR.x,
			y2: pStartR.y,
			stroke: 'rgba(255,255,255,0.2)',
			'stroke-width': 1,
		});

		svg.append(
			mechArmL,
			mechArmR,
			mechArmLHi,
			mechArmRHi,
			svgEl('circle', {
				cx: PIVOT_L.x,
				cy: PIVOT_L.y,
				r: 5,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: PIVOT_R.x,
				cy: PIVOT_R.y,
				r: 5,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			}),
		);

		// ---------- 4. Silueta superior del atleta (pecho apoyado al frente) ----------
		const athlete = svgEl('g', { id: 'athlete-reverse-topdown' });

		athlete.append(
			svgEl('path', {
				d: [
					`M ${CX - 38} 132`,
					`C ${CX - 38} 118, ${CX - 22} 113, ${CX} 113`,
					`C ${CX + 22} 113, ${CX + 38} 118, ${CX + 38} 132`,
					`C ${CX + 38} 145, ${CX + 24} 150, ${CX} 150`,
					`C ${CX - 24} 150, ${CX - 38} 145, ${CX - 38} 132 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular bilateral: Deltoides posterior (cara trasera de hombros) ----------
		const rearGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const rearL = svgEl('path', {
			d: `M ${CX - 14} 147 C ${CX - 26} 148, ${CX - 36} 143, ${CX - 37} 133 C ${CX - 28} 133, ${CX - 18} 137, ${CX - 14} 147 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rearR = svgEl('path', {
			d: `M ${CX + 14} 147 C ${CX + 26} 148, ${CX + 36} 143, ${CX + 37} 133 C ${CX + 28} 133, ${CX + 18} 137, ${CX + 14} 147 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rearFibers = svgEl('path', {
			d: `M ${CX - 18} 143 Q ${CX - 27} 143 ${CX - 34} 137 M ${CX + 18} 143 Q ${CX + 27} 143 ${CX + 34} 137`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		rearGroup.append(rearL, rearR, rearFibers);
		athlete.append(rearGroup);

		// Cabeza vista desde arriba mirando hacia el soporte pectoral
		athlete.append(
			svgEl('ellipse', {
				cx: CX,
				cy: 128,
				rx: 12.5,
				ry: 14,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: `M ${CX - 3} 113 L ${CX} 109 L ${CX + 3} 113`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 6. Brazos articulados (2-bone IK en plano transverso) ----------
		function createArm(shoulder: Vec2) {
			const upper = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#2c2c2c',
				'stroke-width': 10,
				'stroke-linecap': 'round',
			});
			const upperBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.25,
				'stroke-linecap': 'round',
			});
			const fore = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#292929',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.2,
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
			const grip = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 5,
				fill: '#1a1a1a',
				stroke: '#abd600',
				'stroke-width': 1.6,
			});
			athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, grip);
			return { upper, upperBone, fore, foreBone, elbowJoint, grip };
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
		viewTag.textContent = 'VISTA SUPERIOR · EXTENSIÓN HORIZONTAL · DELTOIDES POSTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const abd = computeAbduction(t);

				const degL = lerp(START_DEG_L, END_DEG_L, abd);
				const degR = lerp(START_DEG_R, END_DEG_R, abd);
				const gripPosL = polarPoint(PIVOT_L, MACHINE_ARM_R, degL);
				const gripPosR = polarPoint(PIVOT_R, MACHINE_ARM_R, degR);

				setAttrs(mechArmL, { x2: gripPosL.x, y2: gripPosL.y });
				setAttrs(mechArmLHi, { x2: gripPosL.x, y2: gripPosL.y });
				setAttrs(mechArmR, { x2: gripPosR.x, y2: gripPosR.y });
				setAttrs(mechArmRHi, { x2: gripPosR.x, y2: gripPosR.y });

				const solL = solve2BoneIK(SHOULDER_L, gripPosL, UPPER_ARM_LEN, FOREARM_LEN, -1);
				const solR = solve2BoneIK(SHOULDER_R, gripPosR, UPPER_ARM_LEN, FOREARM_LEN, 1);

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

				// Activación muscular del deltoides posterior
				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.26 + abd * 0.64 + squeezeBoost, 0.26, 1);
				const fillOp = (0.2 + activation * 0.64).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				rearL.setAttribute('fill-opacity', fillOp);
				rearR.setAttribute('fill-opacity', fillOp);
				rearL.setAttribute('stroke-width', strokeW);
				rearR.setAttribute('stroke-width', strokeW);
				rearFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentPosL = polarPoint(PIVOT_L, MACHINE_ARM_R + 14, degL);
					const tangentPosR = polarPoint(PIVOT_R, MACHINE_ARM_R + 14, degR);
					const angleL = isConc ? 270 - degL : 90 - degL;
					const angleR = isConc ? 90 - degR : 270 - degR;
					arrowL.setAttribute(
						'transform',
						`translate(${tangentPosL.x.toFixed(1)} ${tangentPosL.y.toFixed(1)}) rotate(${angleL.toFixed(1)})`,
					);
					arrowR.setAttribute(
						'transform',
						`translate(${tangentPosR.x.toFixed(1)} ${tangentPosR.y.toFixed(1)}) rotate(${angleR.toFixed(1)})`,
					);
					arrowL.setAttribute('stroke', color);
					arrowR.setAttribute('stroke', color);
					forceGroup.setAttribute('opacity', isConc ? '0.9' : '0.76');
				} else {
					forceGroup.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
