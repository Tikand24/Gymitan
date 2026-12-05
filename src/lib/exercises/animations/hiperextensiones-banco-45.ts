import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista lateral, banco de hiperextensiones 45°, bisagra sobre almohadilla de cadera)
const HIP: Vec2 = { x: 184, y: 126 };
const ANKLE: Vec2 = { x: 92, y: 196 };

// Ángulo del torso respecto a la horizontal derecha (-37° = alineación espinal neutra, +42° = flexión abajo)
const TORSO_DEG_TOP = -37;
const TORSO_DEG_BOTTOM = 42;
const TORSO_LEN = 64;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Flexiona desde la cadera sobre la almohadilla bajando el torso con columna neutra y control.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'FLEXIÓN MÁXIMA',
		start: 0.44,
		end: 0.54,
		cue: 'Alcanza el punto inferior manteniendo la espalda larga sin dejar caer la cabeza.',
		emphasis: 'neutral',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.54,
		end: 0.86,
		cue: 'Extiende el torso activando erectores espinales y glúteos de forma fluida y controlada.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'ALINEACIÓN NEUTRA',
		start: 0.86,
		end: 1.0,
		cue: 'Detente en línea recta con las piernas apretando glúteos, evitando hiperextender la zona lumbar.',
		emphasis: 'primary',
	},
];

/** 0 = alineado arriba, 1 = flexionado abajo */
function computeHinge(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

function pointFromHip(deg: number, dist: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: HIP.x + Math.cos(rad) * dist,
		y: HIP.y + Math.sin(rad) * dist,
	};
}

export const hiperextensionesBanco45Animation: ExerciseAnimation = {
	id: 'hiperextensiones-banco-45',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.92,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de hiperextensiones en banco a 45 grados en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco de hiperextensiones 45° ----------
		const bench = svgEl('g', { id: 'hyperext-bench' });
		bench.append(
			svgEl('rect', {
				x: 76,
				y: FLOOR_Y - 5,
				width: 156,
				height: 5,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 96,
				y1: FLOOR_Y - 5,
				x2: 112,
				y2: 184,
				stroke: '#2e2e2e',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 212,
				y1: FLOOR_Y - 5,
				x2: 174,
				y2: 142,
				stroke: '#2e2e2e',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 88,
				y1: 204,
				x2: 178,
				y2: 136,
				stroke: '#353534',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 74,
				y1: 194,
				x2: 94,
				y2: 214,
				stroke: '#444444',
				'stroke-width': 5,
				'stroke-linecap': 'round',
			}),
			// Almohadilla de cadera por debajo de la cresta ilíaca
			svgEl('rect', {
				x: 154,
				y: 128,
				width: 34,
				height: 16,
				rx: 5,
				transform: 'rotate(-37 171 136)',
				fill: '#262626',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guías de trayectoria y alineación neutra ----------
		const topGuide = pointFromHip(TORSO_DEG_TOP, TORSO_LEN + 20);
		const midGuide = pointFromHip((TORSO_DEG_TOP + TORSO_DEG_BOTTOM) / 2, TORSO_LEN + 28);
		const botGuide = pointFromHip(TORSO_DEG_BOTTOM, TORSO_LEN + 20);

		svg.append(
			// Línea neutra de referencia (tobillos -> cadera -> hombros)
			svgEl('line', {
				x1: ANKLE.x,
				y1: ANKLE.y,
				x2: topGuide.x + 12,
				y2: topGuide.y - 9,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Arco de bisagra del torso
			svgEl('path', {
				d: `M ${topGuide.x.toFixed(1)} ${topGuide.y.toFixed(1)} Q ${midGuide.x.toFixed(1)} ${midGuide.y.toFixed(1)} ${botGuide.x.toFixed(1)} ${botGuide.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: topGuide.x, cy: topGuide.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', { cx: botGuide.x, cy: botGuide.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
		);

		// ---------- 3. Silueta del atleta (vista lateral, boca abajo) ----------
		const athlete = svgEl('g', { id: 'athlete-hyperext' });

		// Pierna trasera (profundidad) y delantera apoyadas sobre el banco
		athlete.append(
			svgEl('line', {
				x1: HIP.x - 4,
				y1: HIP.y + 4,
				x2: ANKLE.x + 2,
				y2: ANKLE.y + 4,
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: '#272727',
				'stroke-width': 14.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
			}),
			// Rodillo sobre los tobillos/gemelos
			svgEl('circle', {
				cx: ANKLE.x + 4,
				cy: ANKLE.y - 11,
				r: 7,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.1,
			}),
		);

		// Resaltado secundario: Glúteo mayor en la cadera
		const gluteGlow = svgEl('ellipse', {
			cx: HIP.x - 6,
			cy: HIP.y - 5,
			rx: 12,
			ry: 8,
			transform: `rotate(-35 ${HIP.x - 6} ${HIP.y - 5})`,
			fill: accentColor,
			'fill-opacity': 0.28,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Grupo articulado del torso (eje +X hacia los hombros, -Y es la espalda)
		const torsoGroup = svgEl('g', { id: 'hyperext-torso' });
		torsoGroup.append(
			svgEl('path', {
				d: 'M -4 -10 C 16 -12, 42 -11, 60 -8 C 66 -3, 65 9, 56 12 C 36 12, 14 11, -4 9 C -10 5, -10 -6, -4 -10 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea de columna neutra
			svgEl('line', {
				x1: 2,
				y1: -4,
				x2: 58,
				y2: -4,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Brazo cruzado sobre el pecho
			svgEl('path', {
				d: 'M 54 4 L 46 20 L 30 12',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 9,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 54 4 L 46 20 L 30 12',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Cuello y cabeza alineados con la columna
			svgEl('line', {
				x1: 62,
				y1: -1,
				x2: 72,
				y2: -1,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 84,
				cy: -2,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: Erectores espinales ----------
		const erectorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const erectorShape = svgEl('path', {
			d: 'M 2 -10 C 16 -13, 34 -12, 48 -10 C 48 -4, 34 -3, 18 -3 C 8 -3, 2 -5, 2 -10 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const erectorFibers = svgEl('path', {
			d: 'M 7 -9 Q 25 -10 44 -8 M 9 -6 Q 25 -7 42 -5',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		erectorGroup.append(erectorShape, erectorFibers);
		torsoGroup.append(erectorGroup);

		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(gluteGlow, torsoGroup, hipJoint);
		svg.append(athlete);

		// ---------- 5. Vector de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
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
		viewTag.textContent = 'VISTA LATERAL · BANCO 45° · HIPEREXTENSIONES';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const hinge = computeHinge(t);
				const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, hinge);

				torsoGroup.setAttribute(
					'transform',
					`translate(${HIP.x} ${HIP.y}) rotate(${torsoDeg.toFixed(1)})`,
				);

				// Mayor activación en extensión y bloqueo neutro (brazo de momento gravitacional + contracción pico)
				const extensionFactor = 1 - hinge * 0.55;
				const phaseBoost =
					phase.id === 'lockout' ? 0.22 : phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.24 + extensionFactor * 0.56 + phaseBoost, 0.24, 1);

				erectorShape.setAttribute('fill-opacity', (0.18 + activation * 0.7).toFixed(2));
				erectorShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				erectorFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.16 + activation * 0.45).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = pointFromHip(torsoDeg, TORSO_LEN + 34);
					const tangentDeg = isConc ? torsoDeg - 90 : torsoDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'lockout');
			},
		};
	},
};
