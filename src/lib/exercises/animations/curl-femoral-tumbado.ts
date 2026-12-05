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

// Geometría biomecánica (vista lateral, curl femoral tumbado prono en banco angulado)
const HIP: Vec2 = { x: 184, y: 144 };
const KNEE: Vec2 = { x: 242, y: 152 };
const SHIN_LEN = 54;
const ROLLER_DIST = 46;

// Ángulo de la tibia desde la rodilla en grados SVG (8° = extendida derecha, -112° = flexionada hacia glúteos)
const START_DEG = 8;
const END_DEG = -112;

const WEIGHT_BASE_Y = 148;
const WEIGHT_LIFT_PX = 38;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'FLEXIÓN',
		start: 0,
		end: 0.4,
		cue: 'Flexiona las rodillas llevando el rodillo hacia los glúteos manteniendo la pelvis pegada al banco.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Pausa 1 segundo arriba apretando los isquiotibiales sin despegar la cadera ni arquear la lumbar.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Extiende las piernas de forma lenta y controlada resistiendo el peso hasta casi estirar por completo.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén una microflexión de rodilla al final para conservar tensión constante en los isquiotibiales.',
		emphasis: 'neutral',
	},
];

function polar(origin: Vec2, radius: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * radius,
		y: origin.y + Math.sin(rad) * radius,
	};
}

/** 0 = piernas extendidas, 1 = flexión máxima hacia glúteos */
function computeCurl(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const curlFemoralTumbadoAnimation: ExerciseAnimation = {
	id: 'curl-femoral-tumbado',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de curl femoral tumbado en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina Lying Leg Curl ----------
		const machine = svgEl('g', { id: 'lying-leg-curl-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 44,
				y: 211,
				width: 224,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Torre de pesas izquierda
			svgEl('rect', {
				x: 50,
				y: 74,
				width: 32,
				height: 137,
				rx: 2,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 66,
				y1: 80,
				x2: 66,
				y2: 206,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			// Patas de soporte del banco angulado
			svgEl('rect', {
				x: 118,
				y: 172,
				width: 9,
				height: 39,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 180,
				y: 160,
				width: 10,
				height: 51,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: KNEE.x + 2,
				y1: KNEE.y + 8,
				x2: KNEE.x + 2,
				y2: 211,
				stroke: '#262626',
				'stroke-width': 7,
			}),
			// Asidero delantero para estabilizar el torso
			svgEl('path', {
				d: 'M 118 178 L 96 178 L 96 168',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 3,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Banco angulado (pico en cadera para mantener pelvis apoyada)
			svgEl('path', {
				d: 'M 104 166 L 184 152 L 238 159 L 237 169 L 184 162 L 106 176 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Polea / leva en el eje de la rodilla
			svgEl('circle', {
				cx: KNEE.x + 2,
				cy: KNEE.y + 8,
				r: 9,
				fill: '#1a1a1a',
				stroke: 'rgba(255,255,255,0.25)',
				'stroke-width': 1.2,
			}),
		);

		// Placas de peso animadas
		const weightCable = svgEl('line', {
			x1: 66,
			y1: 80,
			x2: 66,
			y2: WEIGHT_BASE_Y,
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});
		const weightStack = svgEl('g', { id: 'lying-curl-weights' });
		for (let i = 0; i < 4; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 55,
					y: i * 9,
					width: 22,
					height: 7,
					fill: '#2b2b2b',
					stroke: i === 0 ? accentColor : 'rgba(255,255,255,0.18)',
					'stroke-opacity': i === 0 ? 0.65 : 1,
					'stroke-width': 0.9,
				}),
			);
		}
		machine.append(weightCable, weightStack);
		svg.append(machine);

		// ---------- 2. Guía de arco de flexión ----------
		const pStart = polar(KNEE, SHIN_LEN, START_DEG);
		const pEnd = polar(KNEE, SHIN_LEN, END_DEG);
		svg.append(
			svgEl('path', {
				d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${SHIN_LEN} ${SHIN_LEN} 0 0 0 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pStart.x, cy: pStart.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Silueta del atleta (tumbado prono) ----------
		const athlete = svgEl('g', { id: 'athlete-lying-curl' });

		athlete.append(
			// Cabeza apoyada/neutra al frente izquierdo
			svgEl('circle', {
				cx: 97,
				cy: 147,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso prono sobre la sección inclinada del banco
			svgEl('path', {
				d: 'M 110 156 C 122 146, 154 137, 184 136 C 190 140, 190 149, 184 152 C 156 155, 128 162, 112 165 C 107 163, 107 159, 110 156 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo sujetando el asidero frontal
			svgEl('path', {
				d: 'M 122 156 L 106 172 L 96 174',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Muslo apoyado sobre la sección delantera del banco
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: '#282828',
				'stroke-width': 17,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
			}),
			// Indicador de cadera fija en el banco
			svgEl('circle', {
				cx: HIP.x,
				cy: HIP.y,
				r: 3.1,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 1.2,
			}),
		);

		// ---------- 4. Resaltado muscular: Isquiotibiales (cara superior/posterior del muslo prono) ----------
		const hamGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const hamShape = svgEl('path', {
			d: 'M 190 139 C 204 136, 224 139, 237 146 C 236 151, 220 151, 203 148 C 193 146, 188 143, 190 139 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const hamFibers = svgEl('path', {
			d: 'M 194 141 Q 214 141 233 147 M 196 144 Q 214 145 231 149',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		hamGroup.append(hamShape, hamFibers);
		athlete.append(hamGroup);

		// ---------- 5. Pierna inferior + brazo mecánico + rodillo ----------
		const leverArm = svgEl('line', {
			x1: KNEE.x + 2,
			y1: KNEE.y + 8,
			x2: pStart.x,
			y2: pStart.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: pStart.x,
			y2: pStart.y,
			stroke: '#262626',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: pStart.x,
			y2: pStart.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const foot = svgEl('path', {
			d: 'M -4 -3 L 4 -3 L 14 2 L 13 6 L -4 5 Z',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.1,
		});
		const ankleRoller = svgEl('circle', {
			cx: pStart.x,
			cy: pStart.y,
			r: 6.5,
			fill: '#1e1e1e',
			stroke: '#abd600',
			'stroke-width': 1.6,
		});
		const kneeJoint = svgEl('circle', {
			cx: KNEE.x,
			cy: KNEE.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(leverArm, shin, shinBone, foot, ankleRoller, kneeJoint);
		svg.append(athlete);

		// ---------- 6. Vector tangencial de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -9 0 L 9 0 M 3 -4.5 L 9 0 L 3 4.5',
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
		viewTag.textContent = 'VISTA LATERAL · PRONO EN BANCO · CURL FEMORAL TUMBADO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const curl = computeCurl(t);
				const deg = lerp(START_DEG, END_DEG, curl);

				const ankle = polar(KNEE, SHIN_LEN, deg);
				// Rodillo apoyado sobre la cara posterior del tobillo (arriba/atrás)
				const rollerCenter = polar(KNEE, ROLLER_DIST, deg - 9);

				setAttrs(leverArm, { x2: rollerCenter.x, y2: rollerCenter.y });
				setAttrs(shin, { x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x2: ankle.x, y2: ankle.y });
				setAttrs(ankleRoller, { cx: rollerCenter.x, cy: rollerCenter.y });

				// Pie orientado en dorsiflexión/neutra respecto a la tibia en prono
				foot.setAttribute(
					'transform',
					`translate(${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}) rotate(${(deg + 90).toFixed(1)})`,
				);

				// Elevación sincronizada de la pila de pesas
				const stackY = WEIGHT_BASE_Y - curl * WEIGHT_LIFT_PX;
				weightStack.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);
				setAttrs(weightCable, { y2: stackY });

				// Activación muscular (pico en contracción máxima)
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.18 + curl * 0.72 + peakBoost, 0.18, 1);
				hamShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				hamShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				hamFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector tangencial al arco de flexión
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(KNEE, SHIN_LEN + 16, deg);
					const tangentDeg = isConc ? deg - 90 : deg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
