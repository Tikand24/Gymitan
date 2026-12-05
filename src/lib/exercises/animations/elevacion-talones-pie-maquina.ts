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

// Geometría biomecánica (vista lateral, máquina de gemelo de pie sobre escalón)
const STEP_TOP_Y = 198;
const FOREFOOT: Vec2 = { x: 212, y: STEP_TOP_Y - 2 };
const FOOT_LEN = 24;

// Desplazamiento vertical del talón y del cuerpo (negativo = sube en SVG, positivo = baja en estiramiento)
const HEEL_DY_STRETCH = 12; // talón por debajo del escalón (dorsiflexión profunda)
const HEEL_DY_PEAK = -18; // talón elevado al máximo (flexión plantar)

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.38,
		cue: 'Empuja el escalón con la parte delantera de los pies elevando los talones al máximo con rodillas firmes.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Pausa 1 segundo en la cima apretando el gastrocnemio sin balancear ni rebotar.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.54,
		end: 0.86,
		cue: 'Desciende los talones lentamente por debajo del nivel del escalón controlando toda la carga.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.86,
		end: 1.0,
		cue: 'Sostén 1 segundo el estiramiento profundo abajo para eliminar el rebote del tendón de Aquiles.',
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

export const elevacionTalonesPieMaquinaAnimation: ExerciseAnimation = {
	id: 'elevacion-talones-pie-maquina',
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
			'Animación biomecánica de elevación de talones de pie en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura fija de la máquina de gemelo de pie ----------
		const machine = svgEl('g', { id: 'standing-calf-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 112,
				y: 212,
				width: 158,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Torre de placas frontal (derecha)
			svgEl('rect', {
				x: 236,
				y: 44,
				width: 30,
				height: 168,
				rx: 2,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Escalón / bloque elevado para apoyar antepié
			svgEl('rect', {
				x: 204,
				y: STEP_TOP_Y,
				width: 32,
				height: FLOOR_Y - STEP_TOP_Y,
				rx: 2,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
			}),
			// Marca antideslizante del escalón
			svgEl('line', {
				x1: 206,
				y1: STEP_TOP_Y + 3,
				x2: 234,
				y2: STEP_TOP_Y + 3,
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.2,
			}),
			// Línea horizontal de referencia del nivel del escalón (para ver el estiramiento inferior)
			svgEl('line', {
				x1: 158,
				y1: STEP_TOP_Y,
				x2: 204,
				y2: STEP_TOP_Y,
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);
		svg.append(machine);

		// ---------- 2. Placas móviles dentro de la torre ----------
		const weightStack = svgEl('rect', {
			x: 240,
			y: 116,
			width: 22,
			height: 54,
			fill: '#2b2b2b',
			stroke: accentColor,
			'stroke-opacity': 0.55,
			'stroke-width': 1,
		});
		svg.append(weightStack);

		// ---------- 3. Guía vertical de recorrido del talón ----------
		const heelGuideX = FOREFOOT.x - FOOT_LEN - 10;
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

		// ---------- 4. Pie articulado (antepié fijo en escalón, talón sube y baja) ----------
		const footPath = svgEl('path', {
			d: '',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});
		svg.append(footPath);

		// ---------- 5. Cuerpo del atleta + hombreras de la máquina (suben/bajan en bloque) ----------
		const bodyGroup = svgEl('g', { id: 'athlete-standing-calf' });

		// Yugo y hombreras acolchadas conectadas a la torre
		bodyGroup.append(
			svgEl('line', {
				x1: 188,
				y1: 72,
				x2: 244,
				y2: 72,
				stroke: '#353534',
				'stroke-width': 5.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: 176,
				y: 66,
				width: 26,
				height: 11,
				rx: 4,
				fill: '#1e1e1e',
				stroke: accentColor,
				'stroke-width': 1.3,
			}),
		);

		// Pierna trasera (profundidad)
		bodyGroup.append(
			svgEl('line', {
				x1: 185,
				y1: 132,
				x2: 186,
				y2: 194,
				stroke: '#1d1d1d',
				'stroke-width': 12,
				'stroke-linecap': 'round',
			}),
		);

		// Pierna delantera extendida (cadera -> rodilla -> tobillo)
		bodyGroup.append(
			svgEl('line', {
				x1: 192,
				y1: 132,
				x2: 194,
				y2: 164,
				stroke: '#282828',
				'stroke-width': 15,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 194,
				y1: 164,
				x2: 191,
				y2: 196,
				stroke: '#262626',
				'stroke-width': 11.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 192,
				y1: 132,
				x2: 194,
				y2: 164,
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 194,
				y1: 164,
				x2: 191,
				y2: 196,
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 6. Resaltado muscular: Gastrocnemio y sóleo (pantorrilla posterior) ----------
		const calfGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const calfShape = svgEl('path', {
			d: 'M 189 166 C 181 170, 179 180, 184 191 C 187 195, 190 194, 191 188 C 192 179, 192 171, 189 166 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const calfFibers = svgEl('path', {
			d: 'M 186 170 Q 183 179 187 189 M 189 171 Q 187 179 189 188',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		calfGroup.append(calfShape, calfFibers);
		bodyGroup.append(calfGroup);

		// Torso erguido, cabeza y brazo sujetando la agarradera frontal
		bodyGroup.append(
			svgEl('path', {
				d: 'M 182 78 C 186 74, 198 74, 202 80 C 204 98, 203 118, 200 132 C 195 137, 185 137, 182 130 C 180 114, 180 94, 182 78 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: 193,
				cy: 56,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 196 86 L 210 100 L 234 94',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Articulaciones (cadera, rodilla, tobillo)
			svgEl('circle', {
				cx: 192,
				cy: 132,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 194,
				cy: 164,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 191,
				cy: 196,
				r: 3.1,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.3,
			}),
		);

		svg.append(bodyGroup);

		// ---------- 7. Vector de fuerza vertical ----------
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
		viewTag.textContent = 'VISTA LATERAL · FLEXIÓN PLANTAR · GASTROCNEMIO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const dy = lerp(HEEL_DY_STRETCH, HEEL_DY_PEAK, raise);

				bodyGroup.setAttribute('transform', `translate(0 ${dy.toFixed(2)})`);
				setAttrs(weightStack, { y: (124 + dy * 0.75).toFixed(1) });

				// Pie: antepié anclado en el escalón, talón se desplaza con el tobillo
				const heelX = FOREFOOT.x - FOOT_LEN;
				const heelY = STEP_TOP_Y + dy;
				footPath.setAttribute(
					'd',
					`M ${heelX.toFixed(1)} ${(heelY - 5).toFixed(1)} L ${(FOREFOOT.x + 8).toFixed(1)} ${(FOREFOOT.y - 3).toFixed(1)} L ${(FOREFOOT.x + 12).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(FOREFOOT.x - 4).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(heelX - 4).toFixed(1)} ${(heelY + 2).toFixed(1)} Z`,
				);

				// Activación muscular (tensión alta en estiramiento profundo y máxima en cima)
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
						`translate(154 ${(168 + dy).toFixed(1)}) rotate(${dirDeg})`,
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
