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

// Geometría biomecánica (vista lateral, máquina de gemelo sentado a 90° de rodilla)
const HIP: Vec2 = { x: 144, y: 146 };
const LEVER_PIVOT: Vec2 = { x: 108, y: 146 };
const STEP_TOP_Y = 200;
const FOREFOOT: Vec2 = { x: 234, y: STEP_TOP_Y - 2 };
const THIGH_LEN = 66;

// Desplazamiento vertical del talón (positivo = estiramiento bajo el bloque, negativo = elevación)
const HEEL_DY_STRETCH = 12;
const HEEL_DY_PEAK = -18;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.38,
		cue: 'Empuja el bloque con el antepié elevando las rodillas y la palanca mediante flexión plantar.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Mantén 1 segundo arriba apretando el sóleo con las rodillas flexionadas a 90°.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.54,
		end: 0.86,
		cue: 'Desciende los talones de forma lenta y controlada por debajo del nivel del apoyo.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.86,
		end: 1.0,
		cue: 'Pausa 1 segundo en dorsiflexión profunda sin rebotar antes de iniciar la subida.',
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

export const elevacionTalonesSentadoAnimation: ExerciseAnimation = {
	id: 'elevacion-talones-sentado',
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
			'Animación biomecánica de elevación de talones sentado en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura fija de la máquina de gemelo sentado ----------
		const machine = svgEl('g', { id: 'seated-calf-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 92,
				y: 212,
				width: 196,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Poste trasero de pivote de la palanca
			svgEl('rect', {
				x: 103,
				y: 140,
				width: 10,
				height: 72,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Soporte del asiento
			svgEl('rect', {
				x: 138,
				y: 162,
				width: 10,
				height: 50,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: 118,
				y: 154,
				width: 50,
				height: 10,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.26)',
				'stroke-width': 1.2,
			}),
			// Bloque de apoyo para antepié
			svgEl('rect', {
				x: 224,
				y: STEP_TOP_Y,
				width: 34,
				height: FLOOR_Y - STEP_TOP_Y,
				rx: 2,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.2,
			}),
			svgEl('line', {
				x1: 227,
				y1: STEP_TOP_Y + 3,
				x2: 255,
				y2: STEP_TOP_Y + 3,
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.2,
			}),
			// Línea punteada de nivel del bloque
			svgEl('line', {
				x1: 174,
				y1: STEP_TOP_Y,
				x2: 224,
				y2: STEP_TOP_Y,
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);
		svg.append(machine);

		// ---------- 2. Guía vertical del recorrido del talón ----------
		const heelGuideX = 188;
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

		// ---------- 3. Silueta del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-seated-calf' });

		// Torso erguido y cabeza (fijos sobre el asiento)
		athlete.append(
			svgEl('path', {
				d: 'M 134 90 C 138 86, 150 86, 154 92 C 156 110, 156 132, 152 148 C 146 154, 136 154, 132 146 C 130 128, 131 108, 134 90 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: 145,
				cy: 68,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna trasera (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 12.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Muslo y tibia delanteros (rodilla a ~90°)
		const thigh = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x + THIGH_LEN,
			y2: HIP.y,
			stroke: '#282828',
			'stroke-width': 15.5,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x + THIGH_LEN,
			y2: HIP.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			x1: HIP.x + THIGH_LEN,
			y1: HIP.y,
			x2: HIP.x + THIGH_LEN,
			y2: STEP_TOP_Y,
			stroke: '#262626',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: HIP.x + THIGH_LEN,
			y1: HIP.y,
			x2: HIP.x + THIGH_LEN,
			y2: STEP_TOP_Y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Pie articulado (antepié fijo en bloque, talón sube/baja)
		const footPath = svgEl('path', {
			d: '',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});

		// Resaltado muscular: Sóleo (zona posterior-inferior de la pantorrilla)
		const soleusGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const soleusShape = svgEl('path', {
			d: 'M -2 -38 C -10 -32, -12 -18, -8 -6 C -5 -1, -1 -2, -1 -8 C 0 -19, 1 -31, -2 -38 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const soleusFibers = svgEl('path', {
			d: 'M -5 -33 Q -8 -21 -5 -8 M -2 -31 Q -4 -20 -3 -9',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		soleusGroup.append(soleusShape, soleusFibers);

		// Brazo apoyado en la manija de la palanca
		const arm = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#2c2c2c',
			'stroke-width': 7.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Articulaciones
		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.5)',
			'stroke-width': 1.1,
		});
		const kneeJoint = svgEl('circle', {
			cx: HIP.x + THIGH_LEN,
			cy: HIP.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const ankleJoint = svgEl('circle', {
			cx: HIP.x + THIGH_LEN,
			cy: STEP_TOP_Y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.35,
		});

		athlete.append(
			backLeg,
			thigh,
			thighBone,
			shin,
			shinBone,
			soleusGroup,
			footPath,
			arm,
			hipJoint,
			kneeJoint,
			ankleJoint,
		);
		svg.append(athlete);

		// ---------- 4. Brazo de palanca móvil con almohadilla de muslo y disco ----------
		const leverGroup = svgEl('g', { id: 'seated-calf-lever' });
		leverGroup.append(
			// Barra principal de la palanca (pivote en 0,0 -> soporte de discos en 166,0)
			svgEl('line', {
				x1: 0,
				y1: 0,
				x2: 166,
				y2: 0,
				stroke: '#353534',
				'stroke-width': 5.5,
				'stroke-linecap': 'round',
			}),
			// Almohadilla acolchada sobre los muslos (justo encima de la rodilla)
			svgEl('rect', {
				x: 84,
				y: -2,
				width: 26,
				height: 11,
				rx: 4,
				fill: '#1e1e1e',
				stroke: accentColor,
				'stroke-width': 1.3,
			}),
			// Manija vertical para las manos
			svgEl('line', {
				x1: 118,
				y1: 0,
				x2: 118,
				y2: -24,
				stroke: '#444444',
				'stroke-width': 3.5,
				'stroke-linecap': 'round',
			}),
			// Disco olímpico cargado en el extremo frontal
			svgEl('circle', {
				cx: 162,
				cy: 0,
				r: 19,
				fill: 'rgba(18,18,18,0.9)',
				stroke: 'rgba(229,226,225,0.68)',
				'stroke-width': 1.8,
			}),
			svgEl('circle', {
				cx: 162,
				cy: 0,
				r: 12,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: 162,
				cy: 0,
				r: 3.6,
				fill: '#e5e2e1',
			}),
			// Eje de pivote
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.5,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.2,
			}),
		);
		svg.append(leverGroup);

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
		viewTag.textContent = 'VISTA LATERAL · RODILLA 90° · SÓLEO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const dy = lerp(HEEL_DY_STRETCH, HEEL_DY_PEAK, raise);

				// Rodilla mantiene longitud exacta del muslo desde la cadera
				const kneeY = 144 + dy;
				const kneeX = HIP.x + Math.sqrt(Math.max(1, THIGH_LEN * THIGH_LEN - (kneeY - HIP.y) ** 2));
				const ankleX = kneeX;
				const ankleY = STEP_TOP_Y + dy;

				setAttrs(thigh, { x2: kneeX.toFixed(1), y2: kneeY.toFixed(1) });
				setAttrs(thighBone, { x2: kneeX.toFixed(1), y2: kneeY.toFixed(1) });
				setAttrs(shin, {
					x1: kneeX.toFixed(1),
					y1: kneeY.toFixed(1),
					x2: ankleX.toFixed(1),
					y2: ankleY.toFixed(1),
				});
				setAttrs(shinBone, {
					x1: kneeX.toFixed(1),
					y1: kneeY.toFixed(1),
					x2: ankleX.toFixed(1),
					y2: ankleY.toFixed(1),
				});

				backLeg.setAttribute(
					'd',
					`M ${HIP.x - 4} ${HIP.y - 2} L ${(kneeX - 5).toFixed(1)} ${(kneeY - 2).toFixed(1)} L ${(ankleX - 5).toFixed(1)} ${(ankleY - 2).toFixed(1)}`,
				);

				setAttrs(kneeJoint, { cx: kneeX.toFixed(1), cy: kneeY.toFixed(1) });
				setAttrs(ankleJoint, { cx: ankleX.toFixed(1), cy: ankleY.toFixed(1) });

				// Pie: antepié fijo en el bloque, talón sube y baja con el tobillo
				footPath.setAttribute(
					'd',
					`M ${(ankleX - 4).toFixed(1)} ${(ankleY - 4).toFixed(1)} L ${(FOREFOOT.x + 8).toFixed(1)} ${(FOREFOOT.y - 3).toFixed(1)} L ${(FOREFOOT.x + 12).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(FOREFOOT.x - 4).toFixed(1)} ${(FOREFOOT.y + 2).toFixed(1)} L ${(ankleX - 6).toFixed(1)} ${(ankleY + 3).toFixed(1)} Z`,
				);

				// Resaltado muscular del sóleo siguiendo la tibia
				soleusGroup.setAttribute(
					'transform',
					`translate(${ankleX.toFixed(1)} ${ankleY.toFixed(1)})`,
				);

				// Palanca pivota alrededor de LEVER_PIVOT para apoyar sobre el muslo
				const padTargetX = kneeX - 4;
				const padTargetY = kneeY - 12;
				const leverRad = Math.atan2(padTargetY - LEVER_PIVOT.y, padTargetX - LEVER_PIVOT.x);
				const leverDeg = (leverRad * 180) / Math.PI;
				leverGroup.setAttribute(
					'transform',
					`translate(${LEVER_PIVOT.x} ${LEVER_PIVOT.y}) rotate(${leverDeg.toFixed(1)})`,
				);

				// Mano sujeta la manija de la palanca
				const handleX = LEVER_PIVOT.x + Math.cos(leverRad) * 118 + Math.sin(leverRad) * 20;
				const handleY = LEVER_PIVOT.y + Math.sin(leverRad) * 118 - Math.cos(leverRad) * 20;
				arm.setAttribute(
					'd',
					`M 148 98 L 178 114 L ${handleX.toFixed(1)} ${handleY.toFixed(1)}`,
				);

				// Activación muscular del sóleo
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.1 : 0;
				const stretchFloor = phase.id === 'stretch' ? 0.34 : 0.2;
				const activation = clamp(stretchFloor + raise * 0.68 + peakBoost, 0.2, 1);
				soleusShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				soleusShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				soleusFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza vertical junto a la rodilla/pantorrilla
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(298 ${(146 + dy * 1.2).toFixed(1)}) rotate(${dirDeg})`,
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
