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

// Geometría biomecánica (vista lateral, carro inclinado a ~55° sobre rieles)
const ANKLE: Vec2 = { x: 226, y: 196 };
const THIGH_LEN = 55;
const SHIN_LEN = 50;

// Desplazamiento de la cadera a lo largo del riel inclinado (~55° desde horizontal)
const HIP_TOP: Vec2 = { x: 184, y: 112 };
const HIP_BOTTOM: Vec2 = { x: 152, y: 158 };

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Desciende profundamente pegando la espalda y el sacro al respaldo inclinado con rodillas alineadas.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'PROFUNDIDAD',
		start: 0.44,
		end: 0.56,
		cue: 'Alcanza máxima flexión de rodilla sin despegar los talones de la plataforma inferior.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0.56,
		end: 0.88,
		cue: 'Empuja la plataforma con firmeza deslizando el carro hacia arriba con enfoque en cuádriceps.',
		emphasis: 'primary',
	},
	{
		id: 'top',
		label: 'EXTENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Controla arriba sin hiperextender las rodillas manteniendo la carga sobre los cuádriceps.',
		emphasis: 'neutral',
	},
];

/** 0 = arriba (extendido), 1 = sentadilla profunda abajo */
function computeDepth(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

export const sentadillaHackaAnimation: ExerciseAnimation = {
	id: 'sentadilla-hacka',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de sentadilla Hacka en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura fija de la máquina Hacka ----------
		const machine = svgEl('g', { id: 'hack-squat-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 84,
				y: 211,
				width: 196,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Columna trasera de soporte de los rieles
			svgEl('rect', {
				x: 102,
				y: 52,
				width: 10,
				height: 159,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Rieles guía inclinados (~55°)
			svgEl('line', {
				x1: 112,
				y1: 186,
				x2: 204,
				y2: 54,
				stroke: '#353534',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 112,
				y1: 186,
				x2: 204,
				y2: 54,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			}),
			// Plataforma fija de pies (perpendicular al riel)
			svgEl('path', {
				d: 'M 204 211 L 254 176 L 260 185 L 224 211 Z',
				fill: '#242424',
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
		);
		svg.append(machine);

		// ---------- 2. Guía de trayectoria del carro ----------
		svg.append(
			svgEl('line', {
				x1: HIP_TOP.x,
				y1: HIP_TOP.y,
				x2: HIP_BOTTOM.x,
				y2: HIP_BOTTOM.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HIP_BOTTOM.x, cy: HIP_BOTTOM.y, r: 2.5, fill: '#abd600', opacity: 0.75 }),
			svgEl('circle', { cx: HIP_TOP.x, cy: HIP_TOP.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
		);

		// ---------- 3. Carro móvil + torso + hombreras + discos ----------
		const carriageGroup = svgEl('g', { id: 'hack-carriage' });
		carriageGroup.append(
			// Disco olímpico montado en el carro
			svgEl('circle', {
				cx: -34,
				cy: 12,
				r: 17,
				fill: 'rgba(20,20,20,0.9)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 1.8,
			}),
			svgEl('circle', {
				cx: -34,
				cy: 12,
				r: 11,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('circle', { cx: -34, cy: 12, r: 3.5, fill: '#e5e2e1' }),
			// Respaldo móvil inclinado a 55°
			svgEl('path', {
				d: 'M -18 10 L 18 -42 L 28 -35 L -8 17 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Torso del atleta pegado al respaldo
			svgEl('path', {
				d: 'M -6 8 C -2 -6, 12 -28, 22 -42 C 28 -46, 36 -40, 33 -30 C 24 -14, 14 2, 6 12 C 0 16, -8 14, -6 8 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cabeza alineada con el respaldo
			svgEl('circle', {
				cx: 35,
				cy: -54,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Hombreras acolchadas sobre los hombros
			svgEl('rect', {
				x: 16,
				y: -48,
				width: 20,
				height: 9,
				rx: 3,
				fill: '#2a2a2a',
				stroke: accentColor,
				'stroke-width': 1.2,
				transform: 'rotate(35 26 -43)',
			}),
			// Brazo sujetando las agarraderas del carro
			svgEl('path', {
				d: 'M 22 -32 L 16 -14 L 24 -6',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// ---------- 4. Piernas articuladas (2-bone IK desde cadera móvil a tobillo fijo) ----------
		const legsGroup = svgEl('g', { id: 'athlete-hack-legs' });

		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const thigh = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Resaltado muscular: Cuádriceps (rotado dinámicamente a lo largo del muslo)
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: 'M 8 -7 C 20 -11, 36 -10, 48 -5 C 48 0, 36 3, 21 2 C 12 1, 6 -2, 8 -7 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: 'M 12 -5 Q 28 -7 44 -4 M 15 -2 Q 29 -3 42 -1',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);

		const shin = svgEl('line', {
			x1: ANKLE.x,
			y1: ANKLE.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: ANKLE.x,
			y1: ANKLE.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Pie fijo sobre la plataforma inclinada
		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 5} ${ANKLE.y + 2} L ${ANKLE.x + 15} ${ANKLE.y - 12} L ${ANKLE.x + 19} ${ANKLE.y - 7} L ${ANKLE.x - 1} ${ANKLE.y + 8} Z`,
			fill: '#2c2c2c',
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.1,
		});

		const hipJoint = svgEl('circle', {
			cx: HIP_TOP.x,
			cy: HIP_TOP.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const kneeJoint = svgEl('circle', {
			cx: HIP_TOP.x,
			cy: HIP_TOP.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		legsGroup.append(backLeg, thigh, thighBone, quadGroup, shin, shinBone, foot, hipJoint, kneeJoint);
		svg.append(carriageGroup, legsGroup);

		// ---------- 5. Vector de fuerza paralelo al riel ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 6. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · MÁQUINA HACKA · CUÁDRICEPS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const hip: Vec2 = {
					x: lerp(HIP_TOP.x, HIP_BOTTOM.x, depth),
					y: lerp(HIP_TOP.y, HIP_BOTTOM.y, depth),
				};

				carriageGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)})`,
				);

				// Rodilla flexiona hacia adelante/arriba (bendDir = -1)
				const { joint: knee, end: ankle } = solve2BoneIK(hip, ANKLE, THIGH_LEN, SHIN_LEN, -1);

				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(shin, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 5).toFixed(1)} ${(hip.y - 2).toFixed(1)} L ${(knee.x - 6).toFixed(1)} ${(knee.y - 2).toFixed(1)} L ${(ankle.x - 4).toFixed(1)} ${(ankle.y - 3).toFixed(1)}`,
				);

				const thighDeg = (Math.atan2(knee.y - hip.y, knee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighDeg.toFixed(1)})`,
				);

				// Activación muscular (cuádriceps al máximo en profundidad y empuje)
				const concBoost = phase.id === 'concentric' ? 0.16 : phase.id === 'bottom' ? 0.12 : 0;
				const activation = clamp(0.2 + depth * 0.72 + concBoost, 0.2, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza paralelo al riel (~55° -> -55° arriba-derecha, 125° abajo-izquierda)
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -55 : 125;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hip.x + 56).toFixed(1)} ${(hip.y - 24).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'bottom');
			},
		};
	},
};
