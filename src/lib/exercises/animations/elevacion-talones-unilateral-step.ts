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

// Geometría biomecánica (vista lateral, unilateral en step con mancuerna y soporte en rack)
const STEP_TOP_Y = 198;
const FOREFOOT: Vec2 = { x: 206, y: STEP_TOP_Y - 2 };
const FOOT_LEN = 24;

// Desplazamiento vertical del talón y cuerpo
const HEEL_DY_STRETCH = 12;
const HEEL_DY_PEAK = -18;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.38,
		cue: 'Empuja el step a una pierna llevando el talón al punto más alto con la rodilla extendida.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Sostén 1 segundo arriba apretando la pantorrilla mientras la mano libre solo estabiliza.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.54,
		end: 0.86,
		cue: 'Baja el talón despacio por debajo del borde del step controlando el peso de la mancuerna.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.86,
		end: 1.0,
		cue: 'Pausa 1 segundo abajo en estiramiento completo para eliminar el rebote elástico.',
		emphasis: 'neutral',
	},
];

/** 0 = talón abajo (estiramiento profundo), 1 = talón arriba (contracción pico) */
function computeRaise(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutSine((t - 0.54) / 0.32);
	return 0;
}

export const elevacionTalonesUnilateralStepAnimation: ExerciseAnimation = {
	id: 'elevacion-talones-unilateral-step',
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
			'Animación biomecánica de elevación unilateral de talones con mancuerna en step en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Step elevado + poste de rack para equilibrio ----------
		const equipment = svgEl('g', { id: 'unilateral-step-rack' });
		equipment.append(
			// Bloque step elevado
			svgEl('rect', {
				x: 196,
				y: STEP_TOP_Y,
				width: 38,
				height: FLOOR_Y - STEP_TOP_Y,
				rx: 2,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
			}),
			// Superficie antideslizante del step
			svgEl('line', {
				x1: 199,
				y1: STEP_TOP_Y + 3,
				x2: 231,
				y2: STEP_TOP_Y + 3,
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.3,
			}),
			// Línea horizontal de referencia del nivel del step
			svgEl('line', {
				x1: 150,
				y1: STEP_TOP_Y,
				x2: 196,
				y2: STEP_TOP_Y,
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			// Poste vertical del rack (apoyo de equilibrio)
			svgEl('rect', {
				x: 244,
				y: 42,
				width: 9,
				height: FLOOR_Y - 42,
				fill: '#1b1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.1,
			}),
			// Base del rack
			svgEl('rect', {
				x: 234,
				y: 213,
				width: 30,
				height: 7,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Perforaciones técnicas del poste de rack
			svgEl('circle', { cx: 248.5, cy: 70, r: 1.3, fill: 'rgba(255,255,255,0.22)' }),
			svgEl('circle', { cx: 248.5, cy: 86, r: 1.3, fill: 'rgba(255,255,255,0.22)' }),
			svgEl('circle', { cx: 248.5, cy: 102, r: 1.3, fill: 'rgba(255,255,255,0.22)' }),
			svgEl('circle', { cx: 248.5, cy: 118, r: 1.3, fill: 'rgba(255,255,255,0.22)' }),
		);
		svg.append(equipment);

		// ---------- 2. Guía vertical del recorrido del talón ----------
		const heelGuideX = FOREFOOT.x - FOOT_LEN - 12;
		svg.append(
			svgEl('line', {
				x1: heelGuideX,
				y1: STEP_TOP_Y + HEEL_DY_PEAK,
				x2: heelGuideX,
				y2: STEP_TOP_Y + HEEL_DY_STRETCH,
				stroke: accentColor,
				'stroke-opacity': 0.42,
				'stroke-width': 1.5,
				'stroke-dasharray': '3 3',
			}),
			svgEl('circle', {
				cx: heelGuideX,
				cy: STEP_TOP_Y + HEEL_DY_PEAK,
				r: 2.4,
				fill: '#abd600',
				opacity: 0.8,
			}),
			svgEl('circle', {
				cx: heelGuideX,
				cy: STEP_TOP_Y + HEEL_DY_STRETCH,
				r: 2.3,
				fill: accentColor,
				opacity: 0.6,
			}),
		);

		// ---------- 3. Pie activo articulado (antepié fijo en step, talón sube/baja) ----------
		const footPath = svgEl('path', {
			d: '',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});
		svg.append(footPath);

		// ---------- 4. Cuerpo del atleta + mancuerna (suben/bajan en bloque) ----------
		const bodyGroup = svgEl('g', { id: 'athlete-unilateral-calf' });

		// Brazo libre trasero estabilizando en el poste del rack
		bodyGroup.append(
			svgEl('path', {
				d: 'M 190 88 L 214 98 L 244 96',
				fill: 'none',
				stroke: '#1f1f1f',
				'stroke-width': 7,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Pierna libre (flexionada y recogida detrás del tobillo activo)
		bodyGroup.append(
			svgEl('path', {
				d: 'M 183 132 L 194 162 L 174 182',
				fill: 'none',
				stroke: '#1d1d1d',
				'stroke-width': 11.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 174 182 L 164 189',
				fill: 'none',
				stroke: '#242424',
				'stroke-width': 5.5,
				'stroke-linecap': 'round',
			}),
		);

		// Pierna activa extendida (cadera -> rodilla -> tobillo)
		bodyGroup.append(
			svgEl('line', {
				x1: 186,
				y1: 132,
				x2: 188,
				y2: 164,
				stroke: '#282828',
				'stroke-width': 15,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 188,
				y1: 164,
				x2: 185,
				y2: 196,
				stroke: '#262626',
				'stroke-width': 11.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 186,
				y1: 132,
				x2: 188,
				y2: 164,
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 188,
				y1: 164,
				x2: 185,
				y2: 196,
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
		);

		// Resaltado muscular: Gastrocnemio y sóleo en la pierna activa
		const calfGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const calfShape = svgEl('path', {
			d: 'M 183 166 C 175 170, 173 180, 178 191 C 181 195, 184 194, 185 188 C 186 179, 186 171, 183 166 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const calfFibers = svgEl('path', {
			d: 'M 180 170 Q 177 179 181 189 M 183 171 Q 181 179 183 188',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		calfGroup.append(calfShape, calfFibers);
		bodyGroup.append(calfGroup);

		// Torso erguido y cabeza
		bodyGroup.append(
			svgEl('path', {
				d: 'M 176 78 C 180 74, 192 74, 196 80 C 198 98, 197 118, 194 132 C 189 137, 179 137, 176 130 C 174 114, 174 94, 176 78 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: 187,
				cy: 56,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo del lado activo sosteniendo mancuerna hacia abajo
			svgEl('line', {
				x1: 184,
				y1: 86,
				x2: 184,
				y2: 138,
				stroke: '#2c2c2c',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
			}),
			// Mancuerna en mano del lado activo
			svgEl('line', {
				x1: 174,
				y1: 141,
				x2: 194,
				y2: 141,
				stroke: '#a8a8a8',
				'stroke-width': 3,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: 170,
				y: 134,
				width: 6,
				height: 14,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.78,
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 192,
				y: 134,
				width: 6,
				height: 14,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.78,
				'stroke-width': 1.2,
			}),
			// Articulaciones (cadera, rodilla, tobillo)
			svgEl('circle', {
				cx: 186,
				cy: 132,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 188,
				cy: 164,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 185,
				cy: 196,
				r: 3.1,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.35,
			}),
		);

		svg.append(bodyGroup);

		// ---------- 5. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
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
		viewTag.textContent = 'VISTA LATERAL · UNILATERAL EN STEP · GASTROCNEMIO Y SÓLEO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const dy = lerp(HEEL_DY_STRETCH, HEEL_DY_PEAK, raise);

				bodyGroup.setAttribute('transform', `translate(0 ${dy.toFixed(2)})`);

				// Pie activo: antepié fijo en el step, talón sube y baja con el tobillo
				const heelX = FOREFOOT.x - FOOT_LEN;
				const heelY = STEP_TOP_Y + dy;
				footPath.setAttribute(
					'd',
					`M ${heelX.toFixed(1)} ${(heelY - 5).toFixed(1)} L ${(FOREFOOT.x + 8).toFixed(1)} ${(FOREFOOT.y - 3).toFixed(1)} L ${(FOREFOOT.x + 12).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(FOREFOOT.x - 4).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(heelX - 4).toFixed(1)} ${(heelY + 2).toFixed(1)} Z`,
				);

				// Activación muscular
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.1 : 0;
				const stretchFloor = phase.id === 'stretch' ? 0.34 : 0.2;
				const activation = clamp(stretchFloor + raise * 0.68 + peakBoost, 0.2, 1);
				calfShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				calfShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				calfFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza vertical junto a la pantorrilla
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(148 ${(168 + dy).toFixed(1)}) rotate(${dirDeg})`,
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
