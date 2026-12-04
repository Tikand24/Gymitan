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
const FLOOR_Y = 224;

// Geometría biomecánica (vista superior / cenital, atleta orientado hacia arriba)
const CX = 188;
const PIVOT_L: Vec2 = { x: 170, y: 168 };
const PIVOT_R: Vec2 = { x: 206, y: 168 };
const MACHINE_ARM_R = 96;

const SHOULDER_L: Vec2 = { x: 152, y: 156 };
const SHOULDER_R: Vec2 = { x: 224, y: 156 };
const UPPER_ARM_LEN = 46;
const FOREARM_LEN = 46;

// Ángulos de barrido de las palancas en grados (90° = frente/arriba, 180° = izquierda, 0° = derecha)
const OPEN_DEG_L = 166;
const CLOSE_DEG_L = 86;
const OPEN_DEG_R = 14;
const CLOSE_DEG_R = 94;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Junta los brazos al frente en arco horizontal manteniendo los hombros atrás y abajo.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta el pectoral en el centro sin despegar las escápulas del respaldo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Controla la apertura sintiendo el estiramiento progresivo sin soltar la tensión.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Detén la apertura al nivel de los hombros para proteger la articulación glenohumeral.',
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

function computeAdduction(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const pecDeckContractorAnimation: ExerciseAnimation = {
	id: 'pec-deck-contractor',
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
			'Animación biomecánica de Pec Deck o máquina contractor en vista superior',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de máquina Pec Deck (vista superior) ----------
		const machine = svgEl('g', { id: 'pec-deck-machine' });
		machine.append(
			// Columna trasera y bloque de pesas
			svgEl('rect', {
				x: CX - 26,
				y: 192,
				width: 52,
				height: 22,
				rx: 2,
				fill: '#1b1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX - 18,
				y: 197,
				width: 36,
				height: 12,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
			// Asiento (contorno sutil debajo del atleta)
			svgEl('rect', {
				x: CX - 24,
				y: 112,
				width: 48,
				height: 60,
				rx: 6,
				fill: 'rgba(28,27,27,0.55)',
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			// Respaldo acolchado vertical
			svgEl('rect', {
				x: CX - 24,
				y: 172,
				width: 48,
				height: 14,
				rx: 4,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Barra puente de pivotes superiores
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

		// ---------- 2. Guías de arco horizontal ----------
		const pOpenL = polarPoint(PIVOT_L, MACHINE_ARM_R, OPEN_DEG_L);
		const pCloseL = polarPoint(PIVOT_L, MACHINE_ARM_R, CLOSE_DEG_L);
		const pOpenR = polarPoint(PIVOT_R, MACHINE_ARM_R, OPEN_DEG_R);
		const pCloseR = polarPoint(PIVOT_R, MACHINE_ARM_R, CLOSE_DEG_R);

		svg.append(
			svgEl('path', {
				d: `M ${pOpenL.x.toFixed(1)} ${pOpenL.y.toFixed(1)} A ${MACHINE_ARM_R} ${MACHINE_ARM_R} 0 0 1 ${pCloseL.x.toFixed(1)} ${pCloseL.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${pOpenR.x.toFixed(1)} ${pOpenR.y.toFixed(1)} A ${MACHINE_ARM_R} ${MACHINE_ARM_R} 0 0 0 ${pCloseR.x.toFixed(1)} ${pCloseR.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: pCloseL.x,
				cy: pCloseL.y,
				r: 2.3,
				fill: '#abd600',
				opacity: 0.7,
			}),
			svgEl('circle', {
				cx: pCloseR.x,
				cy: pCloseR.y,
				r: 2.3,
				fill: '#abd600',
				opacity: 0.7,
			}),
		);

		// ---------- 3. Brazos mecánicos oscilantes de la máquina ----------
		const mechArmL = svgEl('line', {
			x1: PIVOT_L.x,
			y1: PIVOT_L.y,
			x2: pOpenL.x,
			y2: pOpenL.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const mechArmR = svgEl('line', {
			x1: PIVOT_R.x,
			y1: PIVOT_R.y,
			x2: pOpenR.x,
			y2: pOpenR.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const mechArmLHighlight = svgEl('line', {
			x1: PIVOT_L.x,
			y1: PIVOT_L.y,
			x2: pOpenL.x,
			y2: pOpenL.y,
			stroke: 'rgba(255,255,255,0.2)',
			'stroke-width': 1,
		});
		const mechArmRHighlight = svgEl('line', {
			x1: PIVOT_R.x,
			y1: PIVOT_R.y,
			x2: pOpenR.x,
			y2: pOpenR.y,
			stroke: 'rgba(255,255,255,0.2)',
			'stroke-width': 1,
		});

		svg.append(
			mechArmL,
			mechArmR,
			mechArmLHighlight,
			mechArmRHighlight,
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

		// ---------- 4. Silueta superior del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-topdown' });

		// Hombros y torso superior vistos desde arriba
		athlete.append(
			svgEl('path', {
				d: [
					`M ${CX - 38} 156`,
					`C ${CX - 38} 142, ${CX - 22} 135, ${CX} 135`,
					`C ${CX + 22} 135, ${CX + 38} 142, ${CX + 38} 156`,
					`C ${CX + 38} 168, ${CX + 24} 172, ${CX} 172`,
					`C ${CX - 24} 172, ${CX - 38} 168, ${CX - 38} 156 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular bilateral (Pectoral Mayor en vista superior) ----------
		const pecGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const pecLeft = svgEl('path', {
			d: `M ${CX - 2} 137 C ${CX - 14} 136, ${CX - 28} 140, ${CX - 33} 149 C ${CX - 24} 152, ${CX - 12} 151, ${CX - 2} 148 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const pecRight = svgEl('path', {
			d: `M ${CX + 2} 137 C ${CX + 14} 136, ${CX + 28} 140, ${CX + 33} 149 C ${CX + 24} 152, ${CX + 12} 151, ${CX + 2} 148 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const pecFibers = svgEl('path', {
			d: `M ${CX - 5} 142 Q ${CX - 17} 141 ${CX - 28} 146 M ${CX + 5} 142 Q ${CX + 17} 141 ${CX + 28} 146`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		pecGroup.append(pecLeft, pecRight, pecFibers);
		athlete.append(pecGroup);

		// Cabeza vista desde arriba (centrada contra el respaldo)
		athlete.append(
			svgEl('ellipse', {
				cx: CX,
				cy: 158,
				rx: 12.5,
				ry: 14.5,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.3,
			}),
			// Indicador frontal de orientación de la mirada
			svgEl('path', {
				d: `M ${CX - 3} 143 L ${CX} 139 L ${CX + 3} 143`,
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
		viewTag.textContent = 'VISTA SUPERIOR · ADUCCIÓN HORIZONTAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const add = computeAdduction(t);

				const degL = lerp(OPEN_DEG_L, CLOSE_DEG_L, add);
				const degR = lerp(OPEN_DEG_R, CLOSE_DEG_R, add);
				const gripPosL = polarPoint(PIVOT_L, MACHINE_ARM_R, degL);
				const gripPosR = polarPoint(PIVOT_R, MACHINE_ARM_R, degR);

				// Palancas de la máquina
				setAttrs(mechArmL, { x2: gripPosL.x, y2: gripPosL.y });
				setAttrs(mechArmLHighlight, { x2: gripPosL.x, y2: gripPosL.y });
				setAttrs(mechArmR, { x2: gripPosR.x, y2: gripPosR.y });
				setAttrs(mechArmRHighlight, { x2: gripPosR.x, y2: gripPosR.y });

				// Brazos del atleta mediante 2-bone IK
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

				// Activación muscular (tensión constante de máquina con pico en contracción central)
				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const pecActivation = clamp(0.26 + add * 0.64 + squeezeBoost, 0.26, 1);
				const fillOp = (0.2 + pecActivation * 0.64).toFixed(2);
				const strokeW = (1.1 + pecActivation * 1.1).toFixed(2);
				pecLeft.setAttribute('fill-opacity', fillOp);
				pecRight.setAttribute('fill-opacity', fillOp);
				pecLeft.setAttribute('stroke-width', strokeW);
				pecRight.setAttribute('stroke-width', strokeW);
				pecFibers.setAttribute('stroke-opacity', (0.2 + pecActivation * 0.65).toFixed(2));

				// Vectores tangenciales sobre la curva de movimiento
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentPosL = polarPoint(PIVOT_L, MACHINE_ARM_R + 14, degL);
					const tangentPosR = polarPoint(PIVOT_R, MACHINE_ARM_R + 14, degR);
					// Tangente al círculo en coordenadas SVG (y hacia abajo)
					const angleL = (isConc ? 90 - degL : 270 - degL);
					const angleR = (isConc ? 270 - degR : 90 - degR);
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
					forceGroup.setAttribute('opacity', isConc ? '0.9' : '0.75');
				} else {
					forceGroup.setAttribute('opacity', '0');
				}

				tensionMeter.update(pecActivation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
