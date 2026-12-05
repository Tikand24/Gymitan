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

// Geometría biomecánica (vista lateral, máquina de curl femoral sentado)
const HIP: Vec2 = { x: 158, y: 144 };
const KNEE: Vec2 = { x: 218, y: 142 };
const SHIN_LEN = 54;
const ROLLER_DIST = 46;

// Ángulo de la tibia desde la rodilla en grados SVG (8° = extendida horizontal, 114° = flexionada atrás)
const START_DEG = 8;
const END_DEG = 114;

const WEIGHT_BASE_Y = 148;
const WEIGHT_LIFT_PX = 42;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'FLEXIÓN',
		start: 0,
		end: 0.4,
		cue: 'Flexiona las rodillas tirando del rodillo hacia abajo y atrás con los muslos fijos bajo el soporte.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Pausa 1 segundo en flexión máxima apretando con fuerza los isquiotibiales sin despegar la cadera.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Controla el retorno extendiendo las rodillas lentamente mientras las placas descienden sin chocar.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Aprovecha el estiramiento completo de isquiotibiales en la cadera flexionada antes de repetir.',
		emphasis: 'neutral',
	},
];

function polarDownRight(origin: Vec2, radius: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * radius,
		y: origin.y + Math.sin(rad) * radius,
	};
}

/** 0 = pierna extendida adelante, 1 = rodilla flexionada atrás */
function computeCurl(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const curlFemoralSentadoAnimation: ExerciseAnimation = {
	id: 'curl-femoral-sentado',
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
			'Animación biomecánica de curl femoral sentado en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina Seated Leg Curl ----------
		const machine = svgEl('g', { id: 'seated-leg-curl-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 78,
				y: 211,
				width: 176,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Torre de pesas trasera
			svgEl('rect', {
				x: 84,
				y: 66,
				width: 34,
				height: 145,
				rx: 2,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Guía vertical interna de placas
			svgEl('line', {
				x1: 101,
				y1: 72,
				x2: 101,
				y2: 206,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			// Columna del asiento
			svgEl('rect', {
				x: 168,
				y: 158,
				width: 10,
				height: 53,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Soporte delantero hasta la leva de rodilla
			svgEl('line', {
				x1: KNEE.x,
				y1: KNEE.y + 2,
				x2: KNEE.x,
				y2: 211,
				stroke: '#262626',
				'stroke-width': 7,
			}),
			// Respaldo ligeramente reclinado
			svgEl('path', {
				d: 'M 136 84 L 146 82 L 154 148 L 144 150 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Asiento horizontal acolchado
			svgEl('rect', {
				x: 146,
				y: 149,
				width: 68,
				height: 10,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Polea / leva en el eje de la rodilla
			svgEl('circle', {
				cx: KNEE.x,
				cy: KNEE.y + 4,
				r: 9,
				fill: '#1a1a1a',
				stroke: 'rgba(255,255,255,0.25)',
				'stroke-width': 1.2,
			}),
		);

		// Placas de peso animadas + cable superior
		const weightCable = svgEl('line', {
			x1: 101,
			y1: 72,
			x2: 101,
			y2: WEIGHT_BASE_Y,
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});
		const weightStack = svgEl('g', { id: 'seated-curl-weights' });
		for (let i = 0; i < 4; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 89,
					y: i * 9,
					width: 24,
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
		const pStart = polarDownRight(KNEE, SHIN_LEN, START_DEG);
		const pEnd = polarDownRight(KNEE, SHIN_LEN, END_DEG);
		svg.append(
			svgEl('path', {
				d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${SHIN_LEN} ${SHIN_LEN} 0 0 1 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pStart.x, cy: pStart.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-seated-curl' });

		athlete.append(
			svgEl('circle', {
				cx: 156,
				cy: 64,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 148 80 C 156 77, 166 81, 170 96 C 173 112, 174 132, 170 146 C 164 151, 152 150, 148 142 C 145 126, 144 100, 148 80 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo sujetando el asa del soporte de muslos
			svgEl('path', {
				d: 'M 160 92 L 176 116 L 196 126',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Muslo apoyado horizontalmente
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
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 4. Resaltado muscular: Isquiotibiales (cara inferior del muslo) ----------
		const hamGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const hamShape = svgEl('path', {
			d: 'M 164 147 C 178 152, 198 151, 212 146 C 211 142, 196 141, 178 142 C 168 143, 162 144, 164 147 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const hamFibers = svgEl('path', {
			d: 'M 168 147 Q 188 150 208 146 M 172 145 Q 189 147 206 144',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		hamGroup.append(hamShape, hamFibers);
		athlete.append(hamGroup);

		// Rodillo superior de sujeción de muslos (fijo sobre el cuádriceps)
		athlete.append(
			svgEl('line', {
				x1: 196,
				y1: 129,
				x2: 214,
				y2: 142,
				stroke: '#353534',
				'stroke-width': 3.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: 184,
				y: 123,
				width: 24,
				height: 11,
				rx: 5.5,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Pierna inferior + palanca + rodillo posterior ----------
		const leverArm = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y + 4,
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
		viewTag.textContent = 'VISTA LATERAL · FLEXIÓN DE RODILLA · CURL FEMORAL SENTADO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const curl = computeCurl(t);
				const deg = lerp(START_DEG, END_DEG, curl);

				const ankle = polarDownRight(KNEE, SHIN_LEN, deg);
				const rollerCenter = polarDownRight(KNEE, ROLLER_DIST, deg + 9);

				setAttrs(leverArm, { x2: rollerCenter.x, y2: rollerCenter.y });
				setAttrs(shin, { x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x2: ankle.x, y2: ankle.y });
				setAttrs(ankleRoller, { cx: rollerCenter.x, cy: rollerCenter.y });

				// Pie perpendicular a la tibia
				foot.setAttribute(
					'transform',
					`translate(${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}) rotate(${(deg - 90).toFixed(1)})`,
				);

				// Elevación sincronizada de las placas de peso
				const stackY = WEIGHT_BASE_Y - curl * WEIGHT_LIFT_PX;
				weightStack.setAttribute('transform', `translate(0 ${stackY.toFixed(1)})`);
				setAttrs(weightCable, { y2: stackY });

				// Activación muscular (pico en flexión máxima)
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.18 + curl * 0.72 + peakBoost, 0.18, 1);
				hamShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				hamShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				hamFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector tangencial al arco de flexión
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polarDownRight(KNEE, SHIN_LEN + 16, deg);
					const tangentDeg = isConc ? deg + 90 : deg - 90;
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
