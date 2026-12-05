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

// Geometría biomecánica (vista frontal unilateral junto a torre de polea baja a la izquierda)
const CX = 204;
const SHOULDER_L: Vec2 = { x: CX - 24, y: 84 };
const SHOULDER_R: Vec2 = { x: CX + 24, y: 84 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Polea baja (izquierda) y columna de placas
const PULLEY_LOW: Vec2 = { x: 102, y: 202 };
const PULLEY_TOP: Vec2 = { x: 86, y: 42 };
const STACK_BASE_Y = 148;
const STACK_TRAVEL = 36;

// Ángulo de abducción del brazo derecho respecto a la vertical hacia abajo
// Negativo = cruzado levemente por delante del cuerpo (estiramiento inicial con tensión continua)
const START_ABD_DEG = -16;
const END_ABD_DEG = 88;
const ELBOW_BEND_DEG = 14;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.42,
		cue: 'Eleva el brazo exterior en arco amplio guiando con el codo y aprovechando la tensión constante del cable.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Sostén brevemente a la altura del hombro con el trapecio relajado y el torso firme.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Controla el descenso cruzando ligeramente frente al muslo sin dejar caer las placas.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Aprovecha la línea de tracción horizontal de la polea para cargar el deltoides en elongación.',
		emphasis: 'neutral',
	},
];

function computeRaise(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

function rightArmPoints(abdDeg: number): { elbow: Vec2; hand: Vec2 } {
	const rad1 = (abdDeg * Math.PI) / 180;
	const elbow: Vec2 = {
		x: SHOULDER_R.x + Math.sin(rad1) * UPPER_ARM_LEN,
		y: SHOULDER_R.y + Math.cos(rad1) * UPPER_ARM_LEN,
	};
	const rad2 = ((abdDeg + ELBOW_BEND_DEG) * Math.PI) / 180;
	const hand: Vec2 = {
		x: elbow.x + Math.sin(rad2) * FOREARM_LEN,
		y: elbow.y + Math.cos(rad2) * FOREARM_LEN,
	};
	return { elbow, hand };
}

export const elevacionesLateralesPoleaBajaAnimation: ExerciseAnimation = {
	id: 'elevaciones-laterales-polea-baja',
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
			'Animación biomecánica de elevaciones laterales en polea baja unilateral en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea baja y bloque de placas ----------
		const tower = svgEl('g', { id: 'cable-tower' });
		tower.append(
			// Base y bastidor vertical
			svgEl('rect', {
				x: 56,
				y: 34,
				width: 48,
				height: FLOOR_Y - 34,
				rx: 2,
				fill: '#161616',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.2,
			}),
			// Guías interiores de placas
			svgEl('line', {
				x1: 70,
				y1: 42,
				x2: 70,
				y2: FLOOR_Y - 6,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 90,
				y1: 42,
				x2: 90,
				y2: FLOOR_Y - 6,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			// Columna frontal de polea
			svgEl('rect', {
				x: 98,
				y: 34,
				width: 7,
				height: FLOOR_Y - 34,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			}),
			// Polea superior de reenvío
			svgEl('circle', {
				cx: PULLEY_TOP.x,
				cy: PULLEY_TOP.y,
				r: 5,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.1,
			}),
			// Polea baja principal
			svgEl('circle', {
				cx: PULLEY_LOW.x,
				cy: PULLEY_LOW.y,
				r: 6,
				fill: '#1b1b1b',
				stroke: accentColor,
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: PULLEY_LOW.x,
				cy: PULLEY_LOW.y,
				r: 2,
				fill: '#e5e2e1',
			}),
		);

		// Bloque móvil de pesas
		const weightStack = svgEl('g', { id: 'weight-stack' });
		for (let i = 0; i < 6; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 63,
					y: i * 8,
					width: 34,
					height: 6.5,
					rx: 1,
					fill: i < 3 ? '#2c2c2c' : '#202020',
					stroke: i === 2 ? accentColor : 'rgba(255,255,255,0.2)',
					'stroke-width': i === 2 ? 1.1 : 0.8,
				}),
			);
		}
		tower.append(weightStack);

		// Cable interno hacia el stack
		const internalCable = svgEl('line', {
			x1: 80,
			y1: PULLEY_TOP.y,
			x2: 80,
			y2: STACK_BASE_Y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
		});
		tower.append(internalCable);
		svg.append(tower);

		// ---------- 2. Guía de arco unilateral ----------
		const pStart = rightArmPoints(START_ABD_DEG).hand;
		const pEnd = rightArmPoints(END_ABD_DEG).hand;
		const arcR = UPPER_ARM_LEN + FOREARM_LEN - 2;

		svg.append(
			svgEl('path', {
				d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('line', {
				x1: SHOULDER_R.x,
				y1: SHOULDER_R.y,
				x2: pEnd.x + 14,
				y2: SHOULDER_R.y,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			svgEl('circle', { cx: pStart.x, cy: pStart.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 2.6, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 3. Silueta frontal del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-cable-lateral' });

		// Piernas firmes
		athlete.append(
			svgEl('path', {
				d: `M ${CX - 11} 142 L ${CX - 15} 180 L ${CX - 16} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CX + 11} 142 L ${CX + 15} 180 L ${CX + 16} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('rect', {
				x: CX - 25,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX + 9,
				y: 214,
				width: 16,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			// Torso frontal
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
			// Brazo izquierdo estabilizador apoyado en la torre
			svgEl('path', {
				d: `M ${SHOULDER_L.x} ${SHOULDER_L.y} L ${CX - 54} 102 L 105 98`,
				fill: 'none',
				stroke: '#292929',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${SHOULDER_L.x} ${SHOULDER_L.y} L ${CX - 54} 102 L 105 98`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('circle', {
				cx: SHOULDER_L.x,
				cy: SHOULDER_L.y,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Resaltado muscular: Deltoides lateral derecho ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltR = svgEl('path', {
			d: `M ${SHOULDER_R.x - 3} 76 C ${SHOULDER_R.x + 9} 76, ${SHOULDER_R.x + 14} 85, ${SHOULDER_R.x + 9} 97 C ${SHOULDER_R.x + 2} 96, ${SHOULDER_R.x - 2} 89, ${SHOULDER_R.x - 3} 76 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: `M ${SHOULDER_R.x + 2} 80 Q ${SHOULDER_R.x + 8} 86 ${SHOULDER_R.x + 5} 94 M ${SHOULDER_R.x + 5} 82 Q ${SHOULDER_R.x + 10} 87 ${SHOULDER_R.x + 7} 93`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		deltGroup.append(deltR, deltFibers);
		athlete.append(deltGroup);

		// ---------- 5. Brazo derecho activo + cable cruzado ----------
		const activeCable = svgEl('line', {
			x1: PULLEY_LOW.x,
			y1: PULLEY_LOW.y,
			x2: pStart.x,
			y2: pStart.y,
			stroke: accentColor,
			'stroke-opacity': 0.85,
			'stroke-width': 1.6,
		});

		const upper = svgEl('line', {
			x1: SHOULDER_R.x,
			y1: SHOULDER_R.y,
			x2: SHOULDER_R.x,
			y2: SHOULDER_R.y,
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const upperBone = svgEl('line', {
			x1: SHOULDER_R.x,
			y1: SHOULDER_R.y,
			x2: SHOULDER_R.x,
			y2: SHOULDER_R.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const fore = svgEl('line', {
			x1: SHOULDER_R.x,
			y1: SHOULDER_R.y,
			x2: SHOULDER_R.x,
			y2: SHOULDER_R.y,
			stroke: '#292929',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});
		const foreBone = svgEl('line', {
			x1: SHOULDER_R.x,
			y1: SHOULDER_R.y,
			x2: SHOULDER_R.x,
			y2: SHOULDER_R.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER_R.x,
			cy: SHOULDER_R.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER_R.x,
			cy: SHOULDER_R.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.25,
		});

		// Maneral D-handle en la mano derecha
		const handleGroup = svgEl('g');
		handleGroup.append(
			svgEl('path', {
				d: 'M -5 -4 L 5 -4 L 0 5 Z',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: -6,
				y1: -4,
				x2: 6,
				y2: -4,
				stroke: '#abd600',
				'stroke-width': 2.6,
				'stroke-linecap': 'round',
			}),
		);

		athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint);
		svg.append(athlete, activeCable, handleGroup);

		// ---------- 6. Vector de fuerza tangencial ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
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
		viewTag.textContent = 'VISTA FRONTAL · POLEA BAJA UNILATERAL · DELTOIDES LATERAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const abdDeg = lerp(START_ABD_DEG, END_ABD_DEG, raise);
				const { elbow, hand } = rightArmPoints(abdDeg);

				setAttrs(upper, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(fore, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(foreBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(activeCable, { x2: hand.x, y2: hand.y });
				const cableAng = (Math.atan2(PULLEY_LOW.y - hand.y, PULLEY_LOW.x - hand.x) * 180) / Math.PI - 90;
				handleGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)}) rotate(${cableAng.toFixed(1)})`,
				);

				// Desplazamiento vertical del bloque de pesas
				const stackY = STACK_BASE_Y - raise * STACK_TRAVEL;
				weightStack.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);
				setAttrs(internalCable, { y2: stackY });

				// Tensión continua de polea: base más alta incluso en estiramiento
				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.32 + raise * 0.56 + peakBoost, 0.32, 1);
				deltR.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				deltR.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				deltFibers.setAttribute('stroke-opacity', (0.25 + activation * 0.65).toFixed(2));

				// Vector tangencial
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const rad = (abdDeg * Math.PI) / 180;
					const rArrow = arcR + 15;
					const pos: Vec2 = {
						x: SHOULDER_R.x + Math.sin(rad) * rArrow,
						y: SHOULDER_R.y + Math.cos(rad) * rArrow,
					};
					const ang = isConc ? -abdDeg : 180 - abdDeg;
					forceArrow.setAttribute(
						'transform',
						`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
