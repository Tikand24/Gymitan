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

// Geometría biomecánica (vista lateral, prensa a 45° con rodillas casi extendidas y antepié en borde inferior)
const HIP: Vec2 = { x: 138, y: 174 };
const KNEE: Vec2 = { x: 184, y: 132 };
const ANKLE: Vec2 = { x: 224, y: 96 };

// Vector unitario a lo largo del riel de 45° (hacia arriba-derecha)
const UX = Math.SQRT1_2;
const UY = -Math.SQRT1_2;

// Desplazamiento del carro por flexión plantar / dorsiflexión
const SLIDE_STRETCH = -10;
const SLIDE_PEAK = 16;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0,
		end: 0.38,
		cue: 'Empuja el carro únicamente con los antepiés en el borde inferior sin flexionar las rodillas.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Pausa 1 segundo en máxima flexión plantar contrayendo gastrocnemio y sóleo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.54,
		end: 0.86,
		cue: 'Deja que la plataforma descienda lentamente llevando los tobillos a dorsiflexión profunda.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.86,
		end: 1.0,
		cue: 'Sostén 1 segundo el estiramiento abajo con microflexión segura de rodillas antes de empujar.',
		emphasis: 'neutral',
	},
];

/** 0 = dorsiflexión profunda (estiramiento), 1 = flexión plantar máxima */
function computeRaise(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutSine((t - 0.54) / 0.32);
	return 0;
}

export const elevacionTalonesPrensaAnimation: ExerciseAnimation = {
	id: 'elevacion-talones-prensa',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.46,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de elevación de talones en prensa de piernas a 45 grados en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura fija de la prensa a 45° ----------
		const machine = svgEl('g', { id: 'leg-press-calf-machine' });
		machine.append(
			svgEl('rect', {
				x: 64,
				y: 211,
				width: 230,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 270,
				y: 48,
				width: 10,
				height: 163,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 88,
				y1: 211,
				x2: 108,
				y2: 152,
				stroke: '#2a2a2a',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			// Rieles a 45°
			svgEl('line', {
				x1: 156,
				y1: 196,
				x2: 298,
				y2: 54,
				stroke: '#353534',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 156,
				y1: 196,
				x2: 298,
				y2: 54,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			}),
			// Respaldo y asiento
			svgEl('path', {
				d: 'M 82 122 L 92 114 L 140 178 L 130 186 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 132 184 L 166 178 L 168 188 L 134 194 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Referencia angular 45°
			svgEl('path', {
				d: 'M 190 211 A 34 34 0 0 0 180 187',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
		);
		const angleLabel = svgEl('text', {
			x: 194,
			y: 204,
			fill: accentColor,
			'fill-opacity': 0.78,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		angleLabel.textContent = '45°';
		machine.append(angleLabel);
		svg.append(machine);

		// ---------- 2. Guía de recorrido del carro a 45° ----------
		const sledBaseX = ANKLE.x + 22;
		const sledBaseY = ANKLE.y - 16;
		svg.append(
			svgEl('line', {
				x1: (sledBaseX + SLIDE_STRETCH * UX).toFixed(1),
				y1: (sledBaseY + SLIDE_STRETCH * UY).toFixed(1),
				x2: (sledBaseX + SLIDE_PEAK * UX).toFixed(1),
				y2: (sledBaseY + SLIDE_PEAK * UY).toFixed(1),
				stroke: accentColor,
				'stroke-opacity': 0.42,
				'stroke-width': 1.5,
				'stroke-dasharray': '3 3',
			}),
			svgEl('circle', {
				cx: (sledBaseX + SLIDE_PEAK * UX).toFixed(1),
				cy: (sledBaseY + SLIDE_PEAK * UY).toFixed(1),
				r: 2.4,
				fill: '#abd600',
				opacity: 0.8,
			}),
			svgEl('circle', {
				cx: (sledBaseX + SLIDE_STRETCH * UX).toFixed(1),
				cy: (sledBaseY + SLIDE_STRETCH * UY).toFixed(1),
				r: 2.3,
				fill: accentColor,
				opacity: 0.6,
			}),
		);

		// ---------- 3. Silueta del atleta (rodillas fijas en microflexión segura) ----------
		const athlete = svgEl('g', { id: 'athlete-leg-press-calf' });

		athlete.append(
			// Cabeza, torso y brazo
			svgEl('circle', {
				cx: 89,
				cy: 108,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 96 122 C 104 116, 114 120, 128 140 C 139 156, 148 166, 146 178 C 140 184, 128 182, 120 172 C 108 156, 96 138, 92 130 C 90 126, 92 124, 96 122 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 106 132 L 122 164 L 148 184',
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna trasera (profundidad)
			svgEl('path', {
				d: `M ${HIP.x - 5} ${HIP.y - 3} L ${KNEE.x - 6} ${KNEE.y - 3} L ${ANKLE.x - 5} ${ANKLE.y - 4}`,
				fill: 'none',
				stroke: '#1d1d1d',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Muslo y tibia delanteros (casi extendidos)
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: '#282828',
				'stroke-width': 15.5,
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
			svgEl('line', {
				x1: KNEE.x,
				y1: KNEE.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: '#262626',
				'stroke-width': 11.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: KNEE.x,
				y1: KNEE.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
		);

		// Resaltado muscular: Gastrocnemio y sóleo (cara posterior/inferior de la tibia)
		const shinDeg = (Math.atan2(ANKLE.y - KNEE.y, ANKLE.x - KNEE.x) * 180) / Math.PI;
		const calfGroup = svgEl('g', {
			filter: 'url(#muscle-glow)',
			transform: `translate(${KNEE.x} ${KNEE.y}) rotate(${shinDeg.toFixed(1)})`,
		});
		const calfShape = svgEl('path', {
			d: 'M 6 3 C 14 13, 30 14, 44 6 C 47 3, 45 0, 38 1 C 26 2, 14 1, 6 3 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const calfFibers = svgEl('path', {
			d: 'M 11 6 Q 24 11 40 5 M 14 4 Q 25 8 38 3',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		calfGroup.append(calfShape, calfFibers);

		// Pie articulado pivotando en el tobillo (antepié apoyado en el borde inferior del carro)
		const footPath = svgEl('path', {
			d: '',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.5)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});

		// Articulaciones
		athlete.append(
			calfGroup,
			footPath,
			svgEl('circle', {
				cx: HIP.x,
				cy: HIP.y,
				r: 2.9,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: KNEE.x,
				cy: KNEE.y,
				r: 3,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: ANKLE.x,
				cy: ANKLE.y,
				r: 3.3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.4,
			}),
		);
		svg.append(athlete);

		// ---------- 4. Carro deslizante (pies apoyados en el borde inferior de la plataforma) ----------
		const sledGroup = svgEl('g', { id: 'leg-press-calf-sled' });
		sledGroup.append(
			// Plataforma inclinada perpendicular al riel 45° (desplazada hacia arriba para dejar el talón libre abajo)
			svgEl('rect', {
				x: -4,
				y: -44,
				width: 9,
				height: 52,
				rx: 2,
				fill: '#2a2a2a',
				stroke: 'rgba(229,226,225,0.6)',
				'stroke-width': 1.4,
				transform: 'rotate(-45)',
			}),
			// Borde antideslizante inferior donde apoya el antepié
			svgEl('line', {
				x1: -2,
				y1: 2,
				x2: 6,
				y2: -6,
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1.8,
			}),
			// Brazo del carro hacia los discos
			svgEl('line', {
				x1: 8,
				y1: -8,
				x2: 28,
				y2: -28,
				stroke: '#353534',
				'stroke-width': 5,
				'stroke-linecap': 'round',
			}),
			// Disco olímpico 20KG
			svgEl('circle', {
				cx: 28,
				cy: -28,
				r: 17,
				fill: 'rgba(20,20,20,0.9)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 1.8,
			}),
			svgEl('circle', {
				cx: 28,
				cy: -28,
				r: 11,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: 28,
				cy: -28,
				r: 3.5,
				fill: '#e5e2e1',
			}),
		);
		svg.append(sledGroup);

		// ---------- 5. Vector de fuerza paralelo al riel 45° ----------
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
		viewTag.textContent = 'VISTA LATERAL · PRENSA 45° · GASTROCNEMIO Y SÓLEO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const slide = lerp(SLIDE_STRETCH, SLIDE_PEAK, raise);

				// Posición del antepié empujando el borde inferior del carro
				const ballX = ANKLE.x + 12 + slide * UX;
				const ballY = ANKLE.y - 12 + slide * UY;
				const toeX = ballX - 7;
				const toeY = ballY - 9;
				const heelX = ANKLE.x + 5 - raise * 3;
				const heelY = ANKLE.y + 8 + raise * 2;

				footPath.setAttribute(
					'd',
					`M ${(ANKLE.x - 3).toFixed(1)} ${(ANKLE.y - 3).toFixed(1)} L ${toeX.toFixed(1)} ${toeY.toFixed(1)} L ${(ballX + 2).toFixed(1)} ${(ballY + 2).toFixed(1)} L ${heelX.toFixed(1)} ${heelY.toFixed(1)} Z`,
				);

				// Posicionar carro deslizante justo contra la planta del antepié
				const sledX = ballX + 4;
				const sledY = ballY - 2;
				sledGroup.setAttribute(
					'transform',
					`translate(${sledX.toFixed(1)} ${sledY.toFixed(1)})`,
				);

				// Activación muscular (tensión alta en estiramiento y pico en flexión plantar)
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.1 : 0;
				const stretchFloor = phase.id === 'stretch' ? 0.34 : 0.2;
				const activation = clamp(stretchFloor + raise * 0.68 + peakBoost, 0.2, 1);
				calfShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				calfShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				calfFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza paralelo al riel de 45°
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -45 : 135;
					forceArrow.setAttribute(
						'transform',
						`translate(${(ANKLE.x - 16).toFixed(1)} ${(ANKLE.y - 26).toFixed(1)}) rotate(${dirDeg})`,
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
